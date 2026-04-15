/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import {
  FaChartLine,
  FaCopy,
  FaLink,
  FaPlus,
  FaTrash,
  FaUsers,
  FaRegListAlt,
  FaRegSave,
  FaQuestionCircle,
  FaSmile,
  FaMeh,
  FaFrown,
} from 'react-icons/fa';

import AttractiveGauge from './AttractiveGauge';

import type { AppDispatch, RootState } from '@/redux/store';
import {
  activateTeamProFormForCurrentMonth,
  closeResultsModal,
  createTeamProForm,
  createTeamProSurvey,
  deleteTeamProForm,
  deleteTeamProSurvey,
  fetchTeamProForms,
  fetchTeamProSurveyResults,
  fetchTeamProSurveys,
  openResultsModal,
  setSelectedFormId,
  updateTeamProForm,
  type TeamProForm,
  type TeamProFormStep,
  type TeamProSurvey,
} from '@/redux/slices/teamproSlice';

type SubTab = 'edit' | 'surveys';

const cardClass = 'rounded-xl';

const makeId = () => `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

const firstDayOfCurrentMonth = () => {
  // IMPORTANT: use UTC month start to match backend (backend stores month as UTC first-day YYYY-MM-DD)
  const d = new Date();
  const firstUtc = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
  return firstUtc.toISOString().slice(0, 10);
};

const formatMonth = (ymd: string) => {
  // expects YYYY-MM-DD
  const d = new Date(ymd + 'T00:00:00Z');
  return d.toLocaleString(undefined, { month: 'long', year: 'numeric' });
};

const buildShareUrl = (token: string) => {
  if (typeof window === 'undefined') return `/survey/${token}`;
  const env = process.env.NEXT_PUBLIC_URL;
  const base = env ? env.replace(/\/+$/, '') : window.location.origin;
  return `${base}/survey/${token}`;
};

const defaultSurveySteps = (): TeamProFormStep[] => [
  {
    id: makeId(),
    title: 'TeamPro Survey',
    components: [
      { id: makeId(), type: 'heading', text: 'TeamPro – Mitarbeiter Umfrage', level: 'h2' },
      { id: makeId(), type: 'paragraph', text: 'Bitte beantworte diese Fragen ehrlich. Deine Antworten helfen uns, uns zu verbessern.' },
      { id: makeId(), type: 'text', label: 'Was läuft aktuell gut im Team?', required: false },
      { id: makeId(), type: 'textarea', label: 'Was können wir verbessern?', required: true },
      { id: makeId(), type: 'rating', label: 'Wie zufrieden bist du insgesamt? (1–5)', required: true },
    ],
  },
];

// Hardcoded System Standard Questions (reset target)
const systemStandardSteps = (): TeamProFormStep[] => [
  {
    id: makeId(),
    title: 'TeamPro Standard',
    components: [
      {
        id: makeId(),
        type: 'rating',
        label: 'Sind unsere Abläufe gut organisiert?',
        text: 'Sind unsere Abläufe gut organisiert?',
        required: true,
      },
      {
        id: makeId(),
        type: 'rating',
        label: 'Kommuniziert die Führung offen und klar?',
        text: 'Kommuniziert die Führung offen und klar?',
        required: true,
      },
      {
        id: makeId(),
        type: 'rating',
        label: 'Fühlst du dich für deine Arbeit wertgeschätzt?',
        text: 'Fühlst du dich für deine Arbeit wertgeschätzt?',
        required: true,
      },
    ],
  },
];

export default function TeamProPanel({ companyId }: { companyId: string }) {
  const dispatch = useDispatch<AppDispatch>();
  const { forms, surveys, selectedFormId, resultsModal, results, loading } = useSelector(
    (s: RootState) => s.teampro,
  );

  const [subTab, setSubTab] = useState<SubTab>('surveys');
  const isStandardForm = (f: TeamProForm | null | undefined) => {
    if (!f) return false;
    // Prefer DB flag
    if (typeof (f as any).is_standard === 'boolean') return !!(f as any).is_standard;

    // Fallback heuristic (older DBs)
    const name = String(f.name || '').toLowerCase();
    const desc = String(f.description || '').toLowerCase();
    return name.includes('standard') || desc.includes('standard mitarbeiterumfrage');
  };

  const selectedForm = useMemo(
    () => forms.find((f) => f.id === selectedFormId) || null,
    [forms, selectedFormId],
  );

  const selectedIsStandard = useMemo(() => isStandardForm(selectedForm), [selectedForm?.id]);

  const [draft, setDraft] = useState<TeamProForm | null>(null);

  useEffect(() => {
    if (!companyId) return;
    dispatch(fetchTeamProForms({ companyId }));
    dispatch(fetchTeamProSurveys({ companyId }));
  }, [dispatch, companyId]);

  useEffect(() => {
    if (!selectedForm) {
      setDraft(null);
      return;
    }
    // clone
    setDraft(JSON.parse(JSON.stringify(selectedForm)));
  }, [selectedFormId, selectedForm?.id]);

  const ensureDefaultForm = async (): Promise<TeamProForm> => {
    // Prefer existing "Standard" form if it exists
    const existingStandard = forms.find((f) => isStandardForm(f));
    if (existingStandard) return existingStandard;

    // If any forms exist, still pick the first one (don't auto-create)
    if (forms.length > 0) return forms[0];

    // Otherwise create the system default "Standard" form
    const created = await dispatch(
      createTeamProForm({
        company_id: companyId,
        name: 'TeamPro Standard Formular',
        description: 'Standard Mitarbeiterumfrage',
        steps: defaultSurveySteps(),
        settings: { theme: 'clean' },
      }) as any,
    ).unwrap();

    return created as TeamProForm;
  };

  const handleCreateSurvey = async () => {
    try {
      const form = selectedForm || (await ensureDefaultForm());

      await dispatch(
        createTeamProSurvey({
          company_id: companyId,
          form_id: form.id,
        }) as any,
      ).unwrap();

      toast.success('Umfrage erstellt');
      dispatch(fetchTeamProSurveys({ companyId }));
    } catch (e: any) {
      toast.error(e?.message || String(e));
    }
  };

  const currentMonth = firstDayOfCurrentMonth();
  const currentMonthSurvey = useMemo(
    () => surveys.find((s) => s.month?.slice(0, 10) === currentMonth) || null,
    [surveys, currentMonth],
  );
  const activeFormId = currentMonthSurvey?.form_id || null;
  const hasCurrentMonthSurvey = !!currentMonthSurvey;

  return (
    <div className={`${cardClass} p-5`}>
      {subTab === 'edit' && (
        <div className="flex items-center">
          <div className="inline-flex gap-1">
            <button
              type="button"
              onClick={() => setSubTab('edit')}
              className={`px-4 py-2 text-sm font-semibold font-roboto rounded-lg transition ${
                subTab === 'edit' ? 'bg-white text-[#1477BC] shadow-sm' : 'text-gray-600 hover:text-secondary'
              }`}
            >
              Formular bearbeiten
            </button>
            <button
              type="button"
              onClick={() => setSubTab('surveys')}
              className={`px-4 py-2 text-sm font-semibold font-roboto rounded-lg transition ${
                subTab === 'surveys'
                  ? 'bg-white text-[#1477BC] shadow-sm'
                  : 'text-gray-600 hover:text-secondary'
              }`}
            >
              Meine Umfragen
            </button>
          </div>
        </div>
      )}

      {/* ----------------- Edit Form ----------------- */}
      {subTab === 'edit' && (
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: forms + elements */}
          <div className="lg:col-span-4 lg:sticky lg:top-6 self-start space-y-4">
            <div className="rounded-2xl border border-gray-100 bg-white overflow-hidden shadow-[0_10px_22px_rgba(0,0,0,0.06)]">
              <div className="px-4 py-3 bg-gradient-to-r from-[#F3F8FF] to-white border-b border-gray-100 flex items-center justify-between">
                <div className="inline-flex items-center gap-2">
                  <span className="h-9 w-9 rounded-xl bg-white border border-[#C2DBFE] text-[#1477BC] inline-flex items-center justify-center">
                    <FaRegListAlt size={14} />
                  </span>
                  <div>
                    <div className="text-sm font-semibold text-secondary font-roboto">Formulare</div>
                    <div className="text-xs text-gray-500 font-roboto">Wähle ein Formular zum Bearbeiten</div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const created = await dispatch(
                        createTeamProForm({
                          company_id: companyId,
                          name: `TeamPro Form ${forms.length + 1}`,
                          description: '',
                          steps: defaultSurveySteps(),
                          settings: { theme: 'clean' },
                        }) as any,
                      ).unwrap();
                      dispatch(setSelectedFormId(created.id));
                      toast.success('Formular erstellt');
                    } catch (e: any) {
                      toast.error(e?.message || String(e));
                    }
                  }}
                  className="h-9 inline-flex items-center justify-center gap-2 rounded-xl bg-[#1477BC] hover:bg-[#0F5A93] text-white px-3 text-xs font-semibold font-roboto shadow-[0_10px_20px_rgba(20,119,188,0.22)]"
                >
                  <FaPlus size={11} />
                  Neu
                </button>
              </div>

              <div className="p-4">
                {loading.forms ? (
                  <div className="space-y-2">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <div key={i} className="h-10 bg-gray-100 rounded-xl animate-pulse" />
                    ))}
                  </div>
                ) : forms.length === 0 ? (
                  <div className="text-sm text-gray-500 font-roboto">
                    Keine Formulare gefunden. Klicke auf "Neu", um ein Formular zu erstellen.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {forms.map((f) => {
                      const active = selectedFormId === f.id;
                      const standard = isStandardForm(f);
                      const baseClass = standard
                        ? 'border-[#F5D77A] bg-[#fff0c2] text-secondary hover:bg-[#ffebb0]'
                        : 'border-gray-100 bg-white hover:bg-gray-50 text-gray-700';
                      const activeClass = standard
                        ? 'border-[#E8C85A] bg-[#fff0c2] text-secondary shadow-sm'
                        : 'border-[#C2DBFE] bg-[#F3F8FF] text-secondary shadow-sm';

                      const isActiveForMonth = !!activeFormId && activeFormId === f.id;

                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => dispatch(setSelectedFormId(f.id))}
                          className={`group relative w-full text-left rounded-2xl border px-3 py-2.5 text-sm font-roboto transition-all ${
                            active ? activeClass : baseClass
                          }`}
                        >
                          <div
                            className={`absolute left-0 top-3 bottom-3 w-1 rounded-full ${
                              active
                                ? standard
                                  ? 'bg-[#C79A00]'
                                  : 'bg-[#1477BC]'
                                : standard
                                  ? 'bg-[#E8C85A]'
                                  : 'bg-transparent group-hover:bg-gray-200'
                            }`}
                          />
                          <div className="pl-2">
                            <div className="flex items-center justify-between gap-2">
                              <div className="font-semibold truncate">{f.name}</div>
                              <div className="shrink-0 inline-flex items-center gap-1.5">
                                {isActiveForMonth && (
                                  <span className="inline-flex items-center rounded-full bg-emerald-50 text-[10px] font-bold text-emerald-700 px-2 py-0.5 border border-emerald-200">
                                    Aktiv
                                  </span>
                                )}
                                {standard && (
                                  <span className="inline-flex items-center rounded-full bg-white/70 text-[10px] font-bold text-[#8A6A00] px-2 py-0.5 border border-[#F5D77A]">
                                    Standard
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="text-xs text-gray-500 truncate">{f.description || '—'}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-[0_10px_22px_rgba(0,0,0,0.06)]">
              <div className="flex items-center justify-between">
                <div className="inline-flex items-center gap-2">
                  <span className="h-9 w-9 rounded-xl bg-[#FFF7ED] text-orange-700 border border-orange-100 inline-flex items-center justify-center">
                    <FaQuestionCircle size={14} />
                  </span>
                  <div>
                    <div className="text-sm font-semibold text-secondary font-roboto">Frage hinzufügen</div>
                    <div className="text-xs text-gray-500 font-roboto">Baue deine Umfrage mit Bausteinen</div>
                  </div>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                {[
                  { type: 'text', label: 'Text (einzeilig)' },
                  { type: 'textarea', label: 'Text (mehrzeilig)' },
                  { type: 'multiplechoice', label: 'Auswahl' },
                  { type: 'rating', label: 'Bewertung' },
                ].map((item) => (
                  <button
                    key={item.type}
                    type="button"
                    disabled={!draft}
                    onClick={() => {
                      if (!draft) return;
                      const step0 = draft.steps?.[0] || { id: makeId(), title: 'TeamPro Survey', components: [] };
                      const next = { ...draft };
                      if (!next.steps || next.steps.length === 0) next.steps = [step0];

                      // Keep both label + text so Survey View can render custom titles reliably
                      const base = {
                        id: makeId(),
                        type: item.type,
                        label: `${item.label} question`,
                        text: `${item.label} question`,
                        required: false,
                      };
                      const withOptions =
                        item.type === 'multiplechoice'
                          ? { ...base, options: ['Option 1', 'Option 2'] }
                          : base;

                      next.steps[0].components = [...(next.steps[0].components || []), withOptions];
                      setDraft(next);
                    }}
                    className="h-10 rounded-2xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold font-roboto text-gray-700 disabled:opacity-60 transition"
                  >
                    <span className="inline-flex items-center justify-center gap-2">
                      <FaPlus size={10} className="text-[#1477BC]" />
                      {item.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right: builder */}
          <div className="lg:col-span-8">
            <div className="rounded-2xl border border-gray-100 bg-white overflow-hidden shadow-[0_10px_22px_rgba(0,0,0,0.06)]">
              {!draft ? (
                <div className="p-10 text-sm text-gray-500 font-roboto">Wähle ein Formular aus oder erstelle ein neues, um es zu bearbeiten.</div>
              ) : (
                <>
                  <div className="px-5 py-4 border-b border-gray-100 bg-gradient-to-r from-white to-[#F8FAFC] flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <div className="text-sm font-semibold font-roboto text-secondary">Formular bauen</div>
                      {selectedIsStandard && (
                        <span className="inline-flex items-center rounded-full bg-[#fff0c2] text-[10px] font-bold text-[#8A6A00] px-2 py-0.5 border border-[#F5D77A]">
                          Standard
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-gray-500 font-roboto">Bearbeite Fragen, markiere Pflichtfelder und speichere dann.</div>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {activeFormId === draft.id ? (
                        <span className="inline-flex items-center rounded-full bg-emerald-50 text-xs font-semibold font-roboto text-emerald-700 px-3 py-1 border border-emerald-200">
                          Aktiv für diesen Monat
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={loading.activateForm}
                          onClick={async () => {
                            try {
                              await dispatch(
                                activateTeamProFormForCurrentMonth({ companyId, formId: draft.id }) as any,
                              ).unwrap();
                              toast.success('Form activated (link stays the same)');
                              dispatch(fetchTeamProSurveys({ companyId }));
                            } catch (e: any) {
                              toast.error(e?.message || String(e));
                            }
                          }}
                          className="h-9 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3 text-xs font-semibold font-roboto shadow-[0_10px_20px_rgba(16,185,129,0.22)] disabled:opacity-60"
                          title="Set this form as active for the current month survey"
                        >
                          {loading.activateForm ? 'Activating...' : 'Set as Active'}
                        </button>
                      )}
                      <span className="text-[11px] text-gray-500 font-roboto">
                        Info: Das Aktivieren eines neuen Formulars setzt die Antworten für den aktuellen Monat zurück.
                      </span>
                    </div>
                  </div>

                  <div className="p-5">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium text-gray-700 font-roboto">Formularname</label>
                      <input
                        value={draft.name}
                        onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm font-roboto focus:outline-none focus:ring-2 focus:ring-[#C2DBFE]"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium text-gray-700 font-roboto">Beschreibung</label>
                      <input
                        value={draft.description || ''}
                        onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm font-roboto focus:outline-none focus:ring-2 focus:ring-[#C2DBFE]"
                      />
                    </div>
                  </div>

                  <div className="mt-5">
                    <h4 className="text-sm font-semibold text-secondary font-roboto">Fragen</h4>

                    <div className="mt-3 space-y-3">
                      {(draft.steps?.[0]?.components || []).map((c: any, idx: number) => (
                        <div key={c.id || idx} className="rounded-xl border border-gray-100 p-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1">
                              <div className="text-xs font-semibold text-gray-500 font-roboto">{c.type}</div>
                              {c.type === 'heading' || c.type === 'paragraph' ? (
                                <input
                                  value={c.text || ''}
                                  onChange={(e) => {
                                    const next = { ...draft };
                                    next.steps[0].components[idx] = { ...c, text: e.target.value };
                                    setDraft(next);
                                  }}
                                  className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-roboto"
                                />
                              ) : (
                                <input
                                  value={c.label || c.text || ''}
                                  onChange={(e) => {
                                    const next = { ...draft };
                                    // Set both fields so rendering never falls back to the placeholder.
                                    next.steps[0].components[idx] = { ...c, label: e.target.value, text: e.target.value };
                                    setDraft(next);
                                  }}
                                  className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-roboto"
                                />
                              )}

                              {c.type === 'multiplechoice' && (
                                <div className="mt-2 space-y-2">
                                  {(c.options || []).map((opt: string, oi: number) => (
                                    <div key={oi} className="flex items-center gap-2">
                                      <input
                                        value={opt}
                                        onChange={(e) => {
                                          const next = { ...draft };
                                          const options = [...(c.options || [])];
                                          options[oi] = e.target.value;
                                          next.steps[0].components[idx] = { ...c, options };
                                          setDraft(next);
                                        }}
                                        className="flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm font-roboto"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const next = { ...draft };
                                          const options = (c.options || []).filter((_: any, i2: number) => i2 !== oi);
                                          next.steps[0].components[idx] = { ...c, options };
                                          setDraft(next);
                                        }}
                                        className="h-9 w-9 rounded-lg bg-red-50 text-red-700 hover:bg-red-100"
                                      >
                                        ×
                                      </button>
                                    </div>
                                  ))}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const next = { ...draft };
                                      const options = [...(c.options || []), `Option ${(c.options?.length || 0) + 1}`];
                                      next.steps[0].components[idx] = { ...c, options };
                                      setDraft(next);
                                    }}
                                    className="text-xs font-semibold font-roboto text-[#1477BC]"
                                  >
                                    + Option hinzufügen
                                  </button>
                                </div>
                              )}

                              {c.type !== 'heading' && c.type !== 'paragraph' && (
                                <label className="mt-2 inline-flex items-center gap-2 text-sm font-roboto text-gray-600">
                                  <input
                                    type="checkbox"
                                    checked={!!c.required}
                                    onChange={(e) => {
                                      const next = { ...draft };
                                      next.steps[0].components[idx] = { ...c, required: e.target.checked };
                                      setDraft(next);
                                    }}
                                  />
                                  Pflichtfeld
                                </label>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                const next = { ...draft };
                                next.steps[0].components = next.steps[0].components.filter((_: any, i2: number) => i2 !== idx);
                                setDraft(next);
                              }}
                              className="h-9 w-9 rounded-lg bg-red-50 text-red-700 hover:bg-red-100 shrink-0"
                              title="Remove"
                            >
                              🗑
                            </button>
                          </div>
                        </div>
                      ))}

                      {(draft.steps?.[0]?.components || []).length === 0 && (
                        <div className="rounded-xl border border-dashed border-gray-200 p-6 text-sm text-gray-500 font-roboto">
                          Keine Fragen hinzugefügt. Verwende die Bausteine links, um Fragen zu deinem Formular hinzuzufügen.
                        </div>
                      )}
                    </div>

                    <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="text-xs text-gray-500 font-roboto">
                        Tipp: Markiere wichtige Fragen als <span className="font-semibold">Pflichtfeld</span>.
                      </div>

                        <div className="flex items-center justify-end gap-2">
                        {selectedIsStandard && (
                          <button
                            type="button"
                            disabled={loading.saveForm}
                            onClick={async () => {
                              if (!draft?.id) return;
                              const ok = window.confirm(
                                'Reset this Standard Form to the system default questions? This will overwrite current questions.',
                              );
                              if (!ok) return;

                              try {
                                const nextSteps = systemStandardSteps();
                                setDraft({ ...draft, steps: nextSteps });
                                await dispatch(
                                  updateTeamProForm({
                                    id: draft.id,
                                    data: {
                                      name: draft.name,
                                      description: draft.description,
                                      steps: nextSteps,
                                      settings: draft.settings,
                                    },
                                  }) as any,
                                ).unwrap();
                                toast.success('Standard Form reset to default');
                              } catch (e: any) {
                                toast.error(e?.message || String(e));
                              }
                            }}
                            className="h-10 inline-flex items-center justify-center gap-2 rounded-xl bg-[#fff0c2] hover:bg-[#ffebb0] text-[#8A6A00] px-4 text-sm font-semibold font-roboto border border-[#F5D77A] disabled:opacity-60"
                            title="Reset Standard Form questions"
                          >
                            Zurücksetzen auf Standardfragen
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={loading.saveForm}
                          onClick={async () => {
                            try {
                              await dispatch(
                                updateTeamProForm({
                                  id: draft.id,
                                  data: {
                                    name: draft.name,
                                    description: draft.description,
                                    steps: draft.steps,
                                    settings: draft.settings,
                                  },
                                }) as any,
                              ).unwrap();
                              toast.success('Formular gespeichert');
                            } catch (e: any) {
                              toast.error(e?.message || String(e));
                            }
                          }}
                          className="h-10 inline-flex items-center justify-center gap-2 rounded-xl bg-[#1477BC] hover:bg-[#0F5A93] text-white px-4 text-sm font-semibold font-roboto shadow-[0_10px_20px_rgba(20,119,188,0.22)] disabled:opacity-60"
                        >
                          <FaRegSave size={14} />
                          {loading.saveForm ? 'Speichern...' : 'Formular speichern'}
                        </button>

                        {!selectedIsStandard && activeFormId !== draft.id && (
                          <button
                            type="button"
                            disabled={loading.saveForm}
                            onClick={async () => {
                              if (!draft?.id) return;
                              try {
                                await dispatch(deleteTeamProForm({ id: draft.id }) as any).unwrap();
                                toast.success('Form deleted');
                              } catch (e: any) {
                                toast.error(e?.message || String(e));
                              }
                            }}
                            className="h-10 w-10 inline-flex items-center justify-center rounded-xl bg-red-50 text-red-700 hover:bg-red-100 border border-red-100 disabled:opacity-60"
                            title="Delete form"
                          >
                            <FaTrash size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ----------------- My Surveys ----------------- */}
      {subTab === 'surveys' && (
        <div className="mt-6">
          {surveys.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-gray-200 bg-white p-12 text-center">
              <h5 className="text-lg font-semibold font-roboto text-secondary">Noch keine Umfragen</h5>
              <p className="text-sm text-gray-500 font-roboto mt-2">
                Erstelle deine erste kostenlose Umfrage und sammle Feedback von Mitarbeitern.
              </p>
              <button
                type="button"
                onClick={handleCreateSurvey}
                disabled={loading.createSurvey}
className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-[#002B4E] hover:bg-[#00172B] text-white px-6 py-3 text-sm font-semibold font-roboto shadow-[0_10px_20px_rgba(0,43,78,0.25)] disabled:opacity-60"
              >
                <FaPlus size={12} />
                Erste Umfrage kostenlos erstellen
              </button>
            </div>
          ) : (
            (() => {
              const featured = surveys.find((s) => s.month?.slice(0, 10) === currentMonth) || surveys[0];
              const other = surveys.filter((s) => s.id !== featured?.id);
              const shareUrl = featured ? buildShareUrl(featured.token) : '';
              const avg = Number(featured?.average_rating || 0);
              const submissions = Number(featured?.submissions_count || 0);

              const maxScore = 5;

              return (
                <div className="mt-4 space-y-8">
                  {/* Team Spirit + Current Participation summary (below tabs) */}
                  <div className="flex flex-col lg:flex-row gap-8 lg:gap-16 lg:items-start">
                    {/* Team spirit rating widget (custom SVG gauge + stars) */}
                    <div className="flex-shrink-0 w-full max-w-sm">
                      <div className="rounded-xl bg-transparent">
                        <AttractiveGauge value={avg} max={maxScore} label="" />
                      </div>
                    </div>

                    {/* Current Participation summary */}
                    <div className="flex-1 max-w-lg">
                      <h3 className="text-2xl font-bold font-roboto text-secondary underline underline-offset-4 decoration-2 decoration-gray-300">
                        Aktuelle Teilnahme
                      </h3>
                      <div className="mt-4">
                        <div className="text-4xl font-extrabold font-roboto text-secondary leading-none">{submissions}</div>
                        <div className="mt-3 text-lg text-gray-600 font-roboto">Antworten bisher</div>
                      </div>
                    </div>
                  </div>

                  {/* Tabs under rating / participation when in My Surveys */}
                  <div className="mt-4 flex items-center">
                    <div className="inline-flex gap-1">
                      <button
                        type="button"
                        onClick={() => setSubTab('edit')}
                        className={`px-4 py-2 text-sm font-semibold font-roboto rounded-lg transition ${
                          subTab === 'edit'
                            ? 'bg-white text-[#1477BC] shadow-sm'
                            : 'text-gray-600 hover:text-secondary'
                        }`}
                      >
                        Formular bearbeiten
                      </button>
                      <button
                        type="button"
                        onClick={() => setSubTab('surveys')}
                        className={`px-4 py-2 text-sm font-semibold font-roboto rounded-lg transition ${
                          subTab === 'surveys'
                            ? 'bg-white text-[#1477BC] shadow-sm'
                            : 'text-gray-600 hover:text-secondary'
                        }`}
                      >
                        Meine Umfragen
                      </button>
                    </div>
                  </div>

                  {/* Share card */}
                  <div className="relative rounded-2xl border border-[#C2DBFE] bg-gradient-to-br from-[#E9F7FF] via-white to-[#F3F8FF] p-6 shadow-[0_12px_30px_rgba(20,119,188,0.12)]">
                    <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                      <div>
                        <h5 className="text-lg font-semibold font-roboto text-secondary">
                          Jetzt Team-Check machen
                        </h5>
                        <p className="text-sm text-gray-600 font-roboto mt-1 max-w-2xl">
                          Sende diesen Link einfach an dein Team. Die Teilnahme dauert nur ca. 60 Sekunden und ist anonym.
                        </p>
                        <div className="mt-2 text-xs text-gray-500 font-roboto">
                          {featured?.ceo_companies?.name || 'Firma'} • {featured?.month ? formatMonth(featured.month) : ''}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            if (!featured) return;
                            try {
                              await dispatch(fetchTeamProSurveyResults({ surveyId: featured.id }) as any).unwrap();
                              dispatch(openResultsModal(featured.id));
                            } catch (e: any) {
                              toast.error(e?.message || 'Failed to load results');
                            }
                          }}
                          className="h-10 inline-flex items-center justify-center rounded-xl bg-white/70 hover:bg-white text-[#1477BC] px-4 text-sm font-semibold font-roboto border border-white shadow-sm"
                        >
                          Ergebnisse
                        </button>
                      </div>

                      {/* Delete icon: top-right, subtle */}
                      <button
                        type="button"
                        onClick={async () => {
                          if (!featured) return;
                          try {
                            await dispatch(deleteTeamProSurvey({ id: featured.id }) as any).unwrap();
                            toast.success('Umfrage gelöscht');
                          } catch (e: any) {
                            toast.error(e?.message || String(e));
                          }
                        }}
                        className="absolute top-4 right-4 h-9 w-9 inline-flex items-center justify-center rounded-xl bg-white/70 text-red-700 hover:bg-white border border-white shadow-sm"
                        title="Umfrage löschen"
                      >
                        <FaTrash size={13} />
                      </button>
                    </div>

                    <div className="mt-5 grid grid-cols-[1fr_auto] gap-3 items-center">
                      <div className="min-w-0 rounded-xl bg-white border border-white/60 shadow-sm px-3 py-2 flex items-center gap-2">
                        <span className="h-9 w-9 rounded-lg bg-[#F3F8FF] text-[#1477BC] border border-[#C2DBFE] inline-flex items-center justify-center text-[#1477BC] shrink-0">
                          <FaLink size={14} />
                        </span>
                        <input
                          readOnly
                          value={shareUrl}
                          className="min-w-0 w-full bg-transparent outline-none text-sm font-roboto text-gray-700 truncate"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(shareUrl);
                            toast.success('Link copied');
                          } catch {
                            toast.info(shareUrl);
                          }
                        }}
                        className="h-11 shrink-0 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white px-5 text-sm font-roboto shadow-[0_10px_20px_rgba(16,185,129,0.25)]"
                      >
                        <FaCopy size={14} />
                        Link kopieren
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleCreateSurvey}
                    disabled={loading.createSurvey || hasCurrentMonthSurvey}
                    className="h-11 w-full inline-flex items-center justify-center gap-2 rounded-3xl bg-[#002B4E] hover:bg-[#00172B] text-white px-6 text-sm font-semibold font-roboto shadow-[0_8px_18px_rgba(0,43,78,0.25)] disabled:opacity-60"
                    title={hasCurrentMonthSurvey ? 'Umfrage für diesen Monat existiert bereits' : 'Neue Umfrage erstellen'}
                  >
                    <FaPlus size={12} />
                    Neue Umfrage erstellen
                  </button>

                  {/* Analytics */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-white border border-gray-100 p-4 shadow-[0_10px_22px_rgba(0,0,0,0.06)]">
                      <div className="flex items-center justify-between">
                        <div className="text-sm font-semibold font-roboto text-secondary">Status</div>
                        <span
                          className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold font-roboto border ${
                            featured?.status === 'active'
                              ? 'bg-green-50 text-green-700 border-green-200'
                              : 'bg-gray-50 text-gray-600 border-gray-200'
                          }`}
                        >
                          {featured?.status === 'active' ? 'Aktiv' : 'Geschlossen'}
                        </span>
                      </div>
                      <div className="mt-3 text-sm text-gray-600 font-roboto">
                        Aktuelle Umfrage: {featured?.month ? formatMonth(featured.month) : ''}
                      </div>
                    </div>
                  </div>

                  {/* History */}
                  {other.length > 0 && (
                    <div className="rounded-2xl bg-white border border-gray-100 p-5 shadow-[0_10px_22px_rgba(0,0,0,0.06)]">
                      <div className="text-sm font-semibold font-roboto text-secondary">Vorherige Umfragen</div>
                      <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-3">
                        {other.map((s: TeamProSurvey) => {
                          const u = buildShareUrl(s.token);
                          return (
                            <div key={s.id} className="rounded-2xl border border-gray-100 p-4 hover:shadow-sm transition">
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <div className="text-sm font-semibold font-roboto text-secondary">
                                    {s.ceo_companies?.name || 'Firma'}
                                  </div>
                                  <div className="text-xs text-gray-500 font-roboto mt-1">{formatMonth(s.month)}</div>
                                </div>
                                <span className="text-xs font-semibold font-roboto text-gray-600">
                                  {Number(s.average_rating || 0).toFixed(2)} / 5
                                </span>
                              </div>

                              <div className="mt-3 flex items-center justify-between">
                                <div className="text-xs text-gray-500 font-roboto">
                                  {s.submissions_count || 0} Antworten
                                </div>
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      try {
                                        await navigator.clipboard.writeText(u);
                                        toast.success('Link copied');
                                      } catch {
                                        toast.info(u);
                                      }
                                    }}
                                    className="h-8 px-3 inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs font-semibold font-roboto"
                                  >
                                    <FaCopy size={12} />
                                    Link
                                  </button>

                                  <button
                                    type="button"
                                    onClick={async () => {
                                      try {
                                        await dispatch(fetchTeamProSurveyResults({ surveyId: s.id }) as any).unwrap();
                                        dispatch(openResultsModal(s.id));
                                      } catch (e: any) {
                                        toast.error(e?.message || 'Failed to load results');
                                      }
                                    }}
                                    className="h-8 px-3 inline-flex items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold font-roboto"
                                  >
                                    Ergebnisse
                                  </button>

                                  <button
                                    type="button"
                                    onClick={async () => {
                                      try {
                                        await dispatch(deleteTeamProSurvey({ id: s.id }) as any).unwrap();
                                        toast.success('Umfrage gelöscht');
                                      } catch (e: any) {
                                        toast.error(e?.message || String(e));
                                      }
                                    }}
                                    className="h-8 w-8 inline-flex items-center justify-center rounded-xl bg-red-50 text-red-700 hover:bg-red-100"
                                    title="Delete"
                                  >
                                    <FaTrash size={13} />
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()
          )}

          {/* Results modal */}
          {resultsModal.open && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
              <div className="w-full max-w-3xl rounded-2xl bg-white shadow-xl border border-gray-100">
                <div className="p-5 border-b border-gray-100 flex items-start justify-between gap-3">
                  <div>
                    <div className="text-base font-semibold font-roboto text-secondary">
                      Umfrage-Ergebnisse
                    </div>
                    <div className="text-sm text-gray-500 font-roboto">
                      {results.survey?.ceo_companies?.name || ''} • {results.survey?.month ? formatMonth(results.survey.month) : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => dispatch(closeResultsModal())}
                    className="h-9 w-9 rounded-lg bg-gray-50 hover:bg-gray-100 text-gray-700"
                  >
                    ×
                  </button>
                </div>

                <div className="p-5">
                  {loading.results ? (
                    <div className="text-sm text-gray-500 font-roboto">Lädt...</div>
                  ) : (
                    <>
                      <div className="flex flex-wrap gap-3">
                        <div className="rounded-lg bg-gray-50 border border-gray-100 px-3 py-2 text-sm font-roboto text-gray-700">
                          Antworten: <span className="font-semibold">{results.survey?.submissions_count || results.rows.length}</span>
                        </div>
                        <div className="rounded-lg bg-gray-50 border border-gray-100 px-3 py-2 text-sm font-roboto text-gray-700">
                          Durchschnittliche Bewertung: <span className="font-semibold">{Number(results.survey?.average_rating || 0).toFixed(2)}</span>
                        </div>
                      </div>

                      <div className="mt-4 max-h-[55vh] overflow-auto">
                        <table className="w-full border-collapse">
                          <thead>
                            <tr className="border-b border-gray-100">
                              <th className="text-left text-xs font-semibold text-gray-500 font-roboto py-3">Mitarbeiter</th>
                              <th className="text-left text-xs font-semibold text-gray-500 font-roboto py-3">Bewertung</th>
                              <th className="text-left text-xs font-semibold text-gray-500 font-roboto py-3">Eingereicht</th>
                            </tr>
                          </thead>
                          <tbody>
                            {results.rows.length === 0 ? (
                              <tr>
                                <td colSpan={3} className="py-8 text-center text-sm text-gray-500 font-roboto">
                                  Keine Antworten gefunden.
                                </td>
                              </tr>
                            ) : (
                              results.rows.map((r) => {
                                const name =
                                  `${r.users?.first_name || ''} ${r.users?.last_name || ''}`.trim() ||
                                  r.users?.email ||
                                  r.users?.lead_email ||
                                  r.employee_id ||
                                  'Anonymous';
                                return (
                                  <tr key={r.id} className="border-b border-gray-50">
                                    <td className="py-3 text-sm font-roboto text-secondary">{name}</td>
                                    <td className="py-3 text-sm font-roboto text-gray-700">{r.rating}</td>
                                    <td className="py-3 text-sm font-roboto text-gray-700">
                                      {new Date(r.submitted_at).toLocaleString()}
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
