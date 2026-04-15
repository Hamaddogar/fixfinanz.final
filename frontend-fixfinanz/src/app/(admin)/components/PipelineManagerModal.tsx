/* eslint-disable  @typescript-eslint/no-explicit-any */
'use client';

import React, { useState, useEffect } from 'react';
import { X, Plus, Trash2, Pencil } from 'lucide-react';
import { toast } from 'react-toastify';

interface DemoType {
  id: string;
  name: string;
  firstname_lastname: boolean;
  email: boolean;
  mobile_phone: boolean;
  office_phone: boolean;
  company_name: boolean;
  answer_options: {
    question: string;
    answers: string[];
  }[];
  customer_type: string;
}

interface PipelineManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTypeAdded?: () => void;
}

export default function PipelineManagerModal({ isOpen, onClose, onTypeAdded }: PipelineManagerModalProps) {
  const [demoTypes, setDemoTypes] = useState<DemoType[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingTypes, setLoadingTypes] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  
  // Form state
  const [formData, setFormData] = useState({
    name: '',
    firstname_lastname: true,
    email: true,
    mobile_phone: true,
    office_phone: false,
    company_name: false,
    answer_options_number: '' as number | '',
    customer_type: 'B2C',
  });
  
  const [answerOptions, setAnswerOptions] = useState<{ question: string; answers: string[] }[]>([]);

  useEffect(() => {
    if (isOpen) {
      fetchDemoTypes();
    }
  }, [isOpen]);

  const fetchDemoTypes = async () => {
    setLoadingTypes(true);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/demo-types`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
      });
      
      if (response.ok) {
        const data = await response.json();
        setDemoTypes(data);
      }
    } catch (error) {
      console.error('Error fetching demo types:', error);
    } finally {
      setLoadingTypes(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    
    if (type === 'checkbox') {
      const checked = (e.target as HTMLInputElement).checked;
      setFormData(prev => ({ ...prev, [name]: checked }));
    } else if (name === 'customer_type') {
      // For B2C demo types, company/office fields should be disabled.
      // This prevents accidental creation of B2C pipeline types that still show company fields.
      setFormData(prev => ({
        ...prev,
        customer_type: value,
        ...(value === 'B2C'
          ? { company_name: false, office_phone: false }
          : {}),
      }));
    } else if (name === 'answer_options_number') {
      // Handle empty input - but preserve existing answers
      if (value === '' || value === '0') {
        setFormData(prev => ({ ...prev, [name]: '' }));
        // Don't clear answerOptions - user might be typing
        return;
      }
      
      // Remove leading zeros and parse as integer
      const cleanValue = value.replace(/^0+/, '');
      const num = parseInt(cleanValue);
      
      if (!isNaN(num) && num > 0) {
        setFormData(prev => ({ ...prev, [name]: num }));
        
        // Preserve existing answer options and add new ones if needed
        setAnswerOptions(prevOptions => {
          console.log('Previous options:', prevOptions);
          console.log('Adjusting to:', num, 'questions');
          
          const newOptions = Array.from({ length: num }, (_, i) => {
            // If we already have this question, keep it with all its data
            if (i < prevOptions.length && prevOptions[i]) {
              console.log(`Preserving question ${i + 1}:`, prevOptions[i]);
              return { ...prevOptions[i] }; // Create a new object to avoid reference issues
            }
            // Otherwise create a new empty question
            console.log(`Creating new empty question ${i + 1}`);
            return { question: '', answers: [''] };
          });
          
          console.log('New options result:', newOptions);
          return newOptions;
        });
      }
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleQuestionChange = (index: number, value: string) => {
    const updated = [...answerOptions];
    updated[index] = { ...updated[index], question: value };
    setAnswerOptions(updated);
  };

  const handleAnswerChange = (questionIndex: number, answerIndex: number, value: string) => {
    const updated = [...answerOptions];
    updated[questionIndex].answers[answerIndex] = value;
    setAnswerOptions(updated);
  };

  const addAnswer = (questionIndex: number) => {
    const updated = [...answerOptions];
    updated[questionIndex].answers.push('');
    setAnswerOptions(updated);
  };

  const removeAnswer = (questionIndex: number, answerIndex: number) => {
    const updated = [...answerOptions];
    updated[questionIndex].answers = updated[questionIndex].answers.filter((_, i) => i !== answerIndex);
    setAnswerOptions(updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const url = editingId 
        ? `${process.env.NEXT_PUBLIC_API_URL}/demo-types/${editingId}`
        : `${process.env.NEXT_PUBLIC_API_URL}/demo-types`;
      
      const method = editingId ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({
          name: formData.name,
          firstname_lastname: formData.firstname_lastname,
          email: formData.email,
          mobile_phone: formData.mobile_phone,
          office_phone: formData.office_phone,
          company_name: formData.company_name,
          answer_options: answerOptions,
          customer_type: formData.customer_type,
        }),
      });

      if (response.ok) {
        toast.success(editingId ? 'Pipeline type updated!' : 'Pipeline type added!');
        resetForm();
        await fetchDemoTypes();
        if (onTypeAdded) onTypeAdded();
      } else {
        const errorData = await response.json().catch(() => ({ message: 'Unknown error' }));
        throw new Error(errorData.message || 'Failed to save pipeline type');
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to save pipeline type');
      console.error('Submit error:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (type: DemoType) => {
    console.log('Editing type:', type);
    setEditingId(type.id);
    
    // Properly format answer options to ensure answers is always an array
    const formattedAnswerOptions = (type.answer_options || []).map(option => ({
      question: option.question || '',
      answers: Array.isArray(option.answers) ? option.answers : [''],
    }));
    
    const customerType = (type.customer_type || 'B2C') as string;

    setFormData({
      name: type.name,
      firstname_lastname: type.firstname_lastname ?? true,
      email: type.email ?? true,
      mobile_phone: type.mobile_phone ?? true,
      office_phone:
        customerType === 'B2C' ? false : type.office_phone ?? false,
      company_name:
        customerType === 'B2C' ? false : type.company_name ?? false,
      answer_options_number: formattedAnswerOptions.length,
      customer_type: customerType,
    });
    
    setAnswerOptions(formattedAnswerOptions);
    
    // Scroll to form section
    setTimeout(() => {
      const formElement = document.getElementById('pipeline-form-section');
      if (formElement) {
        formElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 100);
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete "${name}"?`)) return;

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/demo-types/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
      });

      if (response.ok) {
        toast.success('Pipeline type deleted!');
        await fetchDemoTypes();
        if (onTypeAdded) onTypeAdded();
      } else {
        const errorData = await response.json().catch(() => ({ message: 'Unknown error' }));
        throw new Error(errorData.message || 'Failed to delete');
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to delete pipeline type');
      console.error('Delete error:', error);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setFormData({
      name: '',
      firstname_lastname: true,
      email: true,
      mobile_phone: true,
      office_phone: false,
      company_name: false,
      answer_options_number: '',
      customer_type: 'B2C',
    });
    setAnswerOptions([]);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-gray-900">Pipeline Manager</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <div className="p-6">
          {/* Existing Types List */}
          <div className="mb-8">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Bestehende Pipeline-Typen</h3>
            {loadingTypes ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-gray-900"></div>
              </div>
            ) : demoTypes.length === 0 ? (
              <p className="text-gray-500 text-sm">Noch keine Pipeline-Typen vorhanden</p>
            ) : (
              <div className="space-y-2">
                {demoTypes.map((type) => (
                  <div
                    key={type.id}
                    className="flex items-center justify-between p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                  >
                    <div className="flex-1">
                      <p className="font-semibold text-gray-900">{type.name}</p>
                      <p className="text-sm text-gray-600">
                        Kundentyp: {type.customer_type || 'N/A'} | Fragen: {type.answer_options?.length || 0}
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      <button
                        onClick={() => handleEdit(type)}
                        className="text-blue-500 hover:text-blue-700 transition-colors bg-transparent border-0 p-0 cursor-pointer"
                        title="Edit"
                        type="button"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(type.id, type.name)}
                        className="text-red-500 hover:text-red-700 transition-colors bg-transparent border-0 p-0 cursor-pointer"
                        title="Delete"
                        type="button"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Add/Edit Form */}
          <div id="pipeline-form-section" className="border-t border-gray-200 pt-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              {editingId ? 'Pipeline Typ bearbeiten' : 'Neuen Pipeline Typ hinzufügen'}
            </h3>
            
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Pipeline Type Name */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Pipeline Typ *
                </label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="z.B. BKV, PKV, BauFi"
                  required
                />
              </div>

              {/* Field Checkboxes */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  Pflichtfelder
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      name="firstname_lastname"
                      checked={formData.firstname_lastname}
                      onChange={handleInputChange}
                      className="w-4 h-4 text-blue-600 rounded"
                    />
                    <span className="text-sm text-gray-700">Vorname / Nachname</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      name="email"
                      checked={formData.email}
                      onChange={handleInputChange}
                      className="w-4 h-4 text-blue-600 rounded"
                    />
                    <span className="text-sm text-gray-700">E-Mail</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      name="mobile_phone"
                      checked={formData.mobile_phone}
                      onChange={handleInputChange}
                      className="w-4 h-4 text-blue-600 rounded"
                    />
                    <span className="text-sm text-gray-700">Telefon-Nr. (Mobil)</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      name="office_phone"
                      checked={formData.office_phone}
                      onChange={handleInputChange}
                      disabled={formData.customer_type === 'B2C'}
                      className="w-4 h-4 text-blue-600 rounded disabled:opacity-50"
                    />
                    <span className="text-sm text-gray-700">Telefon-Nr. (Büro)</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      name="company_name"
                      checked={formData.company_name}
                      onChange={handleInputChange}
                      disabled={formData.customer_type === 'B2C'}
                      className="w-4 h-4 text-blue-600 rounded disabled:opacity-50"
                    />
                    <span className="text-sm text-gray-700">Firma</span>
                  </label>
                </div>
              </div>

              {/* Customer Type */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Kundentyp *
                </label>
                <select
                  name="customer_type"
                  value={formData.customer_type}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                >
                  <option value="B2C">Privatkunden (B2C)</option>
                  <option value="B2B">Geschäftskunden (B2B)</option>
                </select>
              </div>

              {/* Answer Options Number */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Nummer der Antwortoptionen
                </label>
                <input
                  type="number"
                  name="answer_options_number"
                  value={formData.answer_options_number}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  min="0"
                  max="10"
                  placeholder="0"
                />
              </div>

              {/* Dynamic Answer Options */}
              {formData.answer_options_number && formData.answer_options_number > 0 && (
                <div className="space-y-4">
                  <h4 className="text-sm font-semibold text-gray-900">Answer Options</h4>
                  {answerOptions.map((option, qIndex) => (
                    <div key={qIndex} className="p-4 bg-gray-50 rounded-lg space-y-3">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Frage {qIndex + 1}
                        </label>
                        <input
                          type="text"
                          value={option.question}
                          onChange={(e) => handleQuestionChange(qIndex, e.target.value)}
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          placeholder="Enter question"
                        />
                      </div>
                      
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Mögliche Antworten
                        </label>
                        <div className="space-y-2">
                          {(option.answers || []).map((answer, aIndex) => (
                            <div key={aIndex} className="flex items-center gap-2">
                              <input
                                type="text"
                                value={answer}
                                onChange={(e) => handleAnswerChange(qIndex, aIndex, e.target.value)}
                                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                placeholder={`Answer ${aIndex + 1}`}
                              />
                              {option.answers.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => removeAnswer(qIndex, aIndex)}
                                  className="text-red-500 hover:text-red-700 transition-colors bg-transparent border-0 p-0 cursor-pointer flex-shrink-0"
                                  title="Remove answer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          ))}
                          <button
                            type="button"
                            onClick={() => addAnswer(qIndex)}
                            className="w-8 h-8 flex items-center justify-center rounded-full border-2 transition-all duration-300 hover:scale-110 hover:rotate-90 hover:shadow-lg bg-transparent"
                            style={{ borderColor: '#002d51', color: '#002d51' }}
                            title="Add Answer"
                          >
                            <Plus className="w-5 h-5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Submit Buttons */}
              <div className="flex gap-3 pt-4">
                <button
                  type="submit"
                  disabled={loading}
                  className="px-6 py-2 text-white rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90"
                  style={{ backgroundColor: '#002d51' }}
                >
                  {loading ? 'Speichern...' : editingId ? 'Typ aktualisieren' : 'Typ hinzufügen'}
                </button>
                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="px-6 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors font-medium"
                  >
                    Bearbeitung abbrechen
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
