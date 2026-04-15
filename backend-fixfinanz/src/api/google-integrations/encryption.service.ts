import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';

const ENC_VERSION = 'v1';

function b64urlEncode(buf: Buffer): string {
  return buf
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function b64urlDecode(s: string): Buffer {
  const padded = s.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64');
}

@Injectable()
export class EncryptionService {
  private readonly key: Buffer;

  constructor(private readonly configService: ConfigService) {
    const raw = this.configService.get<string>('GOOGLE_TOKEN_ENCRYPTION_KEY');

    // In production we require an explicit key. In dev, fall back to a derived key
    // so local OAuth can work without extra setup.
    if (!raw) {
      const nodeEnv = (this.configService.get<string>('NODE_ENV') || '').toLowerCase();
      const isProd = nodeEnv === 'production';

      if (!isProd) {
        const secret =
          this.configService.get<string>('JWT_AT_SECRET') ||
          this.configService.get<string>('GOOGLE_OAUTH_STATE_SECRET') ||
          'insecure-dev-secret';

        this.key = createHash('sha256').update(secret, 'utf8').digest();
        return;
      }

      // Allow app to boot without Google features enabled.
      this.key = Buffer.alloc(0);
      return;
    }

    // Accept multiple formats:
    // - base64 of 32 bytes
    // - 64-char hex (32 bytes)
    // - arbitrary passphrase (we sha256 to 32 bytes)
    const trimmed = String(raw).trim();

    // 1) base64
    const decodedB64 = Buffer.from(trimmed, 'base64');
    if (decodedB64.length === 32) {
      this.key = decodedB64;
      return;
    }

    // 2) hex
    if (/^[0-9a-f]{64}$/i.test(trimmed)) {
      this.key = Buffer.from(trimmed, 'hex');
      return;
    }

    // 3) passphrase -> sha256
    if (trimmed.length >= 16) {
      this.key = createHash('sha256').update(trimmed, 'utf8').digest();
      return;
    }

    throw new Error(
      'GOOGLE_TOKEN_ENCRYPTION_KEY is invalid. Provide base64(32 bytes), 64-char hex, or a long passphrase.',
    );
  }

  isEnabled(): boolean {
    return this.key.length === 32;
  }

  encrypt(plain: string): string {
    if (!this.isEnabled()) {
      throw new Error(
        'Token encryption is not configured (set GOOGLE_TOKEN_ENCRYPTION_KEY to enable Google OAuth connections).',
      );
    }

    const iv = randomBytes(12); // recommended size for GCM
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    const ciphertext = Buffer.concat([
      cipher.update(Buffer.from(String(plain), 'utf8')),
      cipher.final(),
    ]);
    const tag = cipher.getAuthTag();

    return [
      ENC_VERSION,
      b64urlEncode(iv),
      b64urlEncode(tag),
      b64urlEncode(ciphertext),
    ].join(':');
  }

  decrypt(enc: string): string {
    if (!this.isEnabled()) {
      throw new Error(
        'Token encryption is not configured (set GOOGLE_TOKEN_ENCRYPTION_KEY to enable Google OAuth connections).',
      );
    }

    const parts = String(enc || '').split(':');
    if (parts.length !== 4 || parts[0] !== ENC_VERSION) {
      throw new Error('Unsupported encrypted token format');
    }

    const iv = b64urlDecode(parts[1]);
    const tag = b64urlDecode(parts[2]);
    const ciphertext = b64urlDecode(parts[3]);

    const decipher = createDecipheriv('aes-256-gcm', this.key, iv);
    decipher.setAuthTag(tag);

    const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return plain.toString('utf8');
  }
}
