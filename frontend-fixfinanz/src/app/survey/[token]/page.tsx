/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { toast } from 'react-toastify';

import api from '@/redux/api/axiosConfig';

type PublicSurvey = {
  id: string;
  token: string;
  month: string;
  status: 'active' | 'closed';
  submissions_count: number;
  average_rating: number;
  company_id: string;
  ceo_companies?: { id: string; name: string } | null;
  ceo_forms?: {
    id: string;
    name: string;
    description?: string | null;
    steps: any[];
    settings?: Record<string, any> | null;
  } | null;
};

const cardClass =
  'bg-white rounded-xl border border-gray-100 shadow-[0_4px_6px_rgba(0,0,0,0.1)]';

const formatMonth = (ymd: string) => {
  const d = new Date(ymd + 'T00:00:00Z');
  return d.toLocaleString(undefined, { month: 'long', year: 'numeric' });
};

export default function SurveyTokenPage() {
  const params = useParams();
  const router = useRouter();
  const token = params.token as string;

  const [loading, setLoading] = useState(true);
  const [survey, setSurvey] = useState<PublicSurvey | null>(null);
  const [formData, setFormData] = useState<Record<string, any>>({});
  // If a form has rating components, each rating is stored under its own component id in formData.
  // overallRating is only used as a fallback when a form has no rating components.
  const [overallRating, setOverallRating] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);
  const [respondentKey, setRespondentKey] = useState<string>('');
  const [alreadySubmitted, setAlreadySubmitted] = useState(false);

  const components = useMemo(() => {
    const steps = survey?.ceo_forms?.steps || [];
    const flat: any[] = [];
    for (const s of steps) {
      for (const c of s?.components || []) flat.push(c);
    }
    return flat;
  }, [survey?.id]);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await api.get(`/teampro/surveys/public/${token}`);
        setSurvey(res.data as PublicSurvey);
      } catch (e: any) {
        toast.error(e?.response?.data?.message || 'Survey not found');
        setSurvey(null);
      } finally {
        setLoading(false);
      }
    };
    if (token) load();
  }, [token]);

  // Anonymous dedupe key: stored per SURVEY (stable even if token changes later).
  useEffect(() => {
    const surveyId = survey?.id;
    if (!token) return;

    try {
      const keyScope = surveyId || token;
      const respondentStorageKey = `teampro_respondent_${keyScope}`;
      let k = window.localStorage.getItem(respondentStorageKey);
      if (!k) {
        k = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? (crypto as any).randomUUID() : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
        window.localStorage.setItem(respondentStorageKey, k!);
      }
      const rk = String(k);
      setRespondentKey(rk);

      // Remember if this respondent already submitted this survey
      if (surveyId) {
        const submittedKey = `teampro_submitted_${surveyId}_${rk}`;
        setAlreadySubmitted(window.localStorage.getItem(submittedKey) === '1');
      } else {
        setAlreadySubmitted(false);
      }
    } catch {
      // If localStorage is blocked, fall back to an in-memory key (dedupe won't work across reloads)
      setRespondentKey(`${Date.now()}_${Math.random().toString(36).slice(2, 10)}`);
      setAlreadySubmitted(false);
    }
  }, [token, survey?.id]);

  const requiredMissing = () => {
    const steps = survey?.ceo_forms?.steps || [];
    const missing: string[] = [];

    for (const step of steps) {
      for (const c of step?.components || []) {
        if (!c?.required) continue;

        if (c.type === 'rating') {
          const v = Number(formData[c.id] || 0);
          if (!v) missing.push(c.label || 'Rating');
          continue;
        }

        const v = formData[c.id];
        if (v === undefined || v === null || String(v).trim() === '') {
          missing.push(c.label || c.text || c.id);
        }
      }
    }

    // KPI: if a form has NO rating components at all, use overallRating as a required KPI.
    const ratingComponents = components.filter((c) => c.type === 'rating');
    if (ratingComponents.length === 0 && !overallRating) missing.push('Rating');

    return missing;
  };

  const submit = async () => {
    if (!survey) return;

    if (!respondentKey) {
      toast.error('Browser storage is required to submit (respondent key missing)');
      return;
    }

    if (alreadySubmitted) {
      toast.info('You already submitted this survey. Thank you!');
      return;
    }

    const missing = requiredMissing();
    if (missing.length) {
      toast.error(`Please fill required fields: ${missing.slice(0, 3).join(', ')}${missing.length > 3 ? '...' : ''}`);
      return;
    }

    // Compute rating KPI for DB:
    // - If the form has rating components, use the average of answered rating components (rounded).
    // - Otherwise use the fallback overallRating.
    const ratingComponents = components.filter((c) => c.type === 'rating');
    const ratingValues = ratingComponents
      .map((c) => Number(formData[c.id] || 0))
      .filter((v) => Number.isFinite(v) && v > 0);

    let ratingForDb = 0;
    if (ratingComponents.length > 0) {
      if (ratingValues.length === 0) {
        toast.error('Please select a rating (1-5)');
        return;
      }
      const avg = ratingValues.reduce((a, b) => a + b, 0) / ratingValues.length;
      ratingForDb = Math.max(1, Math.min(5, Math.round(avg)));
    } else {
      if (!overallRating) {
        toast.error('Please select a rating (1-5)');
        return;
      }
      ratingForDb = overallRating;
    }

    setSubmitting(true);
    try {
      await api.post(`/teampro/surveys/public/${token}/submit`, {
        responses: formData,
        rating: ratingForDb,
        respondent_key: respondentKey,
      });

      // Mark submitted locally to block repeat submissions from same browser profile
      try {
        if (survey.id) {
          window.localStorage.setItem(`teampro_submitted_${survey.id}_${respondentKey}`, '1');
        }
      } catch {
        // ignore
      }

      toast.success('Thank you! Your submission was saved.');
      router.push('/');
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Failed to submit');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-sm text-gray-600 font-roboto">Loading survey...</div>
      </div>
    );
  }

  if (!survey) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className={`${cardClass} p-6 text-center max-w-md w-full`}>
          <h1 className="text-lg font-semibold font-roboto text-secondary">Survey not found</h1>
          <p className="text-sm text-gray-500 font-roboto mt-2">This survey link is invalid or closed.</p>
          <button
            type="button"
            onClick={() => router.push('/')}
            className="mt-5 rounded-lg bg-[#1477BC] hover:bg-[#0F5A93] text-white px-4 py-2 text-sm font-semibold font-roboto"
          >
            Go home
          </button>
        </div>
      </div>
    );
  }

  const steps = survey?.ceo_forms?.steps || [];

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4">
      <div className="max-w-2xl mx-auto space-y-5">
        <div className={`${cardClass} p-6`}>
          <div className="text-xs text-gray-500 font-roboto">{survey.ceo_companies?.name || 'Company'} • {formatMonth(survey.month)}</div>
          <h1 className="text-xl font-semibold font-roboto text-secondary mt-1">{survey.ceo_forms?.name || 'TeamPro Survey'}</h1>
          {survey.ceo_forms?.description ? (
            <p className="text-sm text-gray-600 font-roboto mt-2">{survey.ceo_forms.description}</p>
          ) : null}

          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 font-roboto">
            This survey is anonymous. Your browser stores a single-use key to prevent duplicate submissions.
            {alreadySubmitted ? (
              <div className="mt-2 font-semibold">Status: already submitted ✅</div>
            ) : null}
          </div>
        </div>

        <div className={`${cardClass} p-6 space-y-6`}>
          {/* Fallback overall rating (only if form has no rating components at all) */}
          {components.filter((c) => c.type === 'rating').length === 0 && (
            <div>
              <label className="text-sm font-medium text-gray-700 font-roboto">
                Rating <span className="text-red-500">*</span>
              </label>
              <div className="mt-2 flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setOverallRating(v)}
                    className={`h-10 w-10 rounded-lg border text-sm font-semibold font-roboto transition ${
                      overallRating >= v
                        ? 'bg-[#1477BC] text-white border-[#1477BC]'
                        : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
          )}

          {steps.map((step: any) => (
            <div key={step.id} className="space-y-4">
              {step.title ? (
                <div className="text-base font-semibold font-roboto text-secondary">{step.title}</div>
              ) : null}

              {(step.components || []).map((c: any) => {
                if (c.type === 'heading') {
                  return (
                    <div key={c.id} className="text-lg font-semibold font-roboto text-secondary">
                      {c.text}
                    </div>
                  );
                }
                if (c.type === 'paragraph') {
                  return (
                    <div key={c.id} className="text-sm text-gray-600 font-roboto">
                      {c.text}
                    </div>
                  );
                }

                if (c.type === 'rating') {
                  const value = Number(formData[c.id] || 0);
                  const label = c.label || c.text || 'Rating';
                  return (
                    <div key={c.id}>
                      <label className="text-sm font-medium text-gray-700 font-roboto">
                        {label} {c.required ? <span className="text-red-500">*</span> : null}
                      </label>
                      <div className="mt-2 flex items-center gap-2">
                        {[1, 2, 3, 4, 5].map((v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() => setFormData((p) => ({ ...p, [c.id]: v }))}
                            className={`h-10 w-10 rounded-lg border text-sm font-semibold font-roboto transition ${
                              value >= v
                                ? 'bg-[#1477BC] text-white border-[#1477BC]'
                                : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                            }`}
                          >
                            {v}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                }

                if (c.type === 'multiplechoice') {
                  const label = c.label || c.text || 'Choose';
                  return (
                    <div key={c.id}>
                      <label className="text-sm font-medium text-gray-700 font-roboto">
                        {label} {c.required ? <span className="text-red-500">*</span> : null}
                      </label>
                      <div className="mt-2 space-y-2">
                        {(c.options || []).map((opt: string) => (
                          <label key={opt} className="flex items-center gap-2 text-sm font-roboto text-gray-700">
                            <input
                              type="radio"
                              name={c.id}
                              value={opt}
                              checked={formData[c.id] === opt}
                              onChange={(e) => setFormData((p) => ({ ...p, [c.id]: e.target.value }))}
                            />
                            {opt}
                          </label>
                        ))}
                      </div>
                    </div>
                  );
                }

                if (c.type === 'textarea') {
                  const label = c.label || c.text || 'Answer';
                  return (
                    <div key={c.id}>
                      <label className="text-sm font-medium text-gray-700 font-roboto">
                        {label} {c.required ? <span className="text-red-500">*</span> : null}
                      </label>
                      <textarea
                        rows={4}
                        value={formData[c.id] || ''}
                        onChange={(e) => setFormData((p) => ({ ...p, [c.id]: e.target.value }))}
                        className="mt-2 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-roboto focus:outline-none focus:ring-2 focus:ring-[#C2DBFE]"
                      />
                    </div>
                  );
                }

                // default text
                return (
                  <div key={c.id}>
                    <label className="text-sm font-medium text-gray-700 font-roboto">
                      {c.label || c.text || 'Answer'} {c.required ? <span className="text-red-500">*</span> : null}
                    </label>
                    <input
                      value={formData[c.id] || ''}
                      onChange={(e) => setFormData((p) => ({ ...p, [c.id]: e.target.value }))}
                      className="mt-2 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-roboto focus:outline-none focus:ring-2 focus:ring-[#C2DBFE]"
                    />
                  </div>
                );
              })}
            </div>
          ))}

          <div className="pt-2 flex items-center justify-end">
            <button
              type="button"
              onClick={submit}
              disabled={submitting || !survey || !respondentKey || alreadySubmitted}
              className="rounded-lg bg-[#1477BC] hover:bg-[#0F5A93] text-white px-5 py-2.5 text-sm font-semibold font-roboto disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : 'Submit survey'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
