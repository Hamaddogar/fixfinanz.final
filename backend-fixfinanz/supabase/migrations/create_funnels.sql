import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateFunnelTables1703001000000 implements MigrationInterface {
  name = 'CreateFunnelTables1703001000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create funnels table
    await queryRunner.query(`
      CREATE TABLE "funnels" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "name" varchar NOT NULL,
        "description" text,
        "status" varchar NOT NULL DEFAULT 'draft' CHECK (status IN ('active', 'inactive', 'draft')),
        "created_at" TIMESTAMP DEFAULT now(),
        "updated_at" TIMESTAMP DEFAULT now(),
        "public_link" varchar UNIQUE,
        "short_url" varchar UNIQUE,
        "pipeline_id" uuid NOT NULL,
        "pipeline_name" varchar NOT NULL,
        "stage_id" uuid,
        "stage_name" varchar,
        "leads" integer DEFAULT 0,
        "views" integer DEFAULT 0,
        "conversions" integer DEFAULT 0,
        "conversion_rate" decimal(5,2) DEFAULT 0.00,
        "user_id" uuid NOT NULL,
        "company_id" uuid,
        CONSTRAINT "FK_funnels_pipeline" FOREIGN KEY ("pipeline_id") REFERENCES "pipelines"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_funnels_stage" FOREIGN KEY ("stage_id") REFERENCES "stages"("id") ON DELETE SET NULL,
        CONSTRAINT "FK_funnels_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_funnels_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE
      )
    `);

    // Create funnel_steps table
    await queryRunner.query(`
      CREATE TABLE "funnel_steps" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "funnel_id" uuid NOT NULL,
        "step_order" integer NOT NULL,
        "title" varchar NOT NULL,
        "created_at" TIMESTAMP DEFAULT now(),
        "updated_at" TIMESTAMP DEFAULT now(),
        CONSTRAINT "FK_funnel_steps_funnel" FOREIGN KEY ("funnel_id") REFERENCES "funnels"("id") ON DELETE CASCADE,
        CONSTRAINT "UQ_funnel_steps_order" UNIQUE ("funnel_id", "step_order")
      )
    `);

    // Create funnel_components table
    await queryRunner.query(`
      CREATE TABLE "funnel_components" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "step_id" uuid NOT NULL,
        "component_order" integer NOT NULL,
        "type" varchar NOT NULL,
        "text" text,
        "level" varchar,
        "input_type" varchar,
        "src" varchar,
        "alt" varchar,
        "link" varchar,
        "author" varchar,
        "color" varchar,
        "background_color" varchar,
        "font_size" varchar,
        "created_at" TIMESTAMP DEFAULT now(),
        "updated_at" TIMESTAMP DEFAULT now(),
        CONSTRAINT "FK_funnel_components_step" FOREIGN KEY ("step_id") REFERENCES "funnel_steps"("id") ON DELETE CASCADE
      )
    `);

    // Create funnel_design_meta table for additional design settings
    await queryRunner.query(`
      CREATE TABLE "funnel_design_meta" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "funnel_id" uuid NOT NULL UNIQUE,
        "template_used" varchar,
        "last_modified" TIMESTAMP DEFAULT now(),
        "created_at" TIMESTAMP DEFAULT now(),
        "updated_at" TIMESTAMP DEFAULT now(),
        CONSTRAINT "FK_funnel_design_meta_funnel" FOREIGN KEY ("funnel_id") REFERENCES "funnels"("id") ON DELETE CASCADE
      )
    `);

    // Create indexes for better performance
    await queryRunner.query(`CREATE INDEX "IDX_funnels_user_id" ON "funnels" ("user_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_funnels_company_id" ON "funnels" ("company_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_funnels_pipeline_id" ON "funnels" ("pipeline_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_funnels_stage_id" ON "funnels" ("stage_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_funnels_status" ON "funnels" ("status")`);
    await queryRunner.query(`CREATE INDEX "IDX_funnels_public_link" ON "funnels" ("public_link")`);
    await queryRunner.query(`CREATE INDEX "IDX_funnels_short_url" ON "funnels" ("short_url")`);
    await queryRunner.query(`CREATE INDEX "IDX_funnel_steps_funnel_id" ON "funnel_steps" ("funnel_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_funnel_components_step_id" ON "funnel_components" ("step_id")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_funnel_components_step_id"`);
    await queryRunner.query(`DROP INDEX "IDX_funnel_steps_funnel_id"`);
    await queryRunner.query(`DROP INDEX "IDX_funnels_short_url"`);
    await queryRunner.query(`DROP INDEX "IDX_funnels_public_link"`);
    await queryRunner.query(`DROP INDEX "IDX_funnels_status"`);
    await queryRunner.query(`DROP INDEX "IDX_funnels_stage_id"`);
    await queryRunner.query(`DROP INDEX "IDX_funnels_pipeline_id"`);
    await queryRunner.query(`DROP INDEX "IDX_funnels_company_id"`);
    await queryRunner.query(`DROP INDEX "IDX_funnels_user_id"`);
    
    await queryRunner.query(`DROP TABLE "funnel_design_meta"`);
    await queryRunner.query(`DROP TABLE "funnel_components"`);
    await queryRunner.query(`DROP TABLE "funnel_steps"`);
    await queryRunner.query(`DROP TABLE "funnels"`);
  }
}