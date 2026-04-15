'use client';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { MyOfferForm } from '@/types/Form';
import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { AppDispatch, RootState } from '@/redux/store';
import {
  createOfferSubmission,
  fetchInsurancePolicyTemplates,
} from '@/redux/slices/offerSubmissionsSlice';

const INITIAL_FORM: MyOfferForm = {
  targetGroup: null,
  occupationalGroup: null,
  insuranceTopic: null,
  problemDescription: null,
  solutionDescription: null,
};

  // Mapping start ============

  export const TARGET_GROUP_LABELS: Record<string, string> = {
    private: 'Private customers',
    business: 'Business customers',
  };

  export const OCCUPATIONAL_GROUP_LABELS: Record<string, string> = {
    civil_servant: 'Civil servant',
    union_salaried: 'Union salaried',
    self_employed_solo: 'Self-employed solo',
    employee_full_part_time: 'Employee full/part-time',
  };
  // Mapping end ============

  // Option Start ============
  export const OCCUPATIONAL_GROUP_OPTIONS = Object.entries(
    OCCUPATIONAL_GROUP_LABELS,
  ).map(([value, label]) => ({ value, label }));

  export const TARGET_GROUP_OPTIONS = Object.entries(TARGET_GROUP_LABELS).map(
    ([value, label]) => ({ value, label }),
  );
// Option End ============
  

export const MyOfferSection = () => {
  const [formData, setFormData] = useState<MyOfferForm>(INITIAL_FORM);
  const [isOpenModal, setIsOpenModal] = useState(false);

  const dispatch = useDispatch<AppDispatch>();
  const { loading, error, insuranceTemplates, templatesLoading } = useSelector(
    (state: RootState) => state.offerSubmissions,
  );

  
    
  const filteredTemplates = useMemo(() => {
    if (!formData.targetGroup) return [];
    if (formData.targetGroup === 'private') {
      return insuranceTemplates.filter((t) => t.visible_role11);
    }
    if (formData.targetGroup === 'business') {
      return insuranceTemplates.filter((t) => t.visible_role10);
    }
    return insuranceTemplates;
  }, [insuranceTemplates, formData.targetGroup]);



  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (
      !formData.targetGroup ||
      !formData.occupationalGroup ||
      !formData.insuranceTopic ||
      !formData.problemDescription ||
      !formData.solutionDescription
    ) {
      alert('Please fill in all fields');
      return;
    }

    try {
      await dispatch(
        createOfferSubmission({
          targetGroup: formData.targetGroup,
          occupationalGroup: formData.occupationalGroup,
          insuranceTopic: formData.insuranceTopic,
          problemDescription: formData.problemDescription,
          solutionDescription: formData.solutionDescription,
        }),
      ).unwrap();

      setFormData(INITIAL_FORM);
      setIsOpenModal(false);
    } catch {
      // ошибка уже в Redux state (error)
    }
  };

  useEffect(() => {
    dispatch(fetchInsurancePolicyTemplates());
  }, [dispatch]);

  return (
    <div className="min-h-screen grid bg-slate-50 font-sans">
      <button
        onClick={() => setIsOpenModal(true)}
        className="bg-[#002d51] w-fit h-fit ml-auto hover:bg-emerald-600 disabled:opacity-50 text-white border-none px-6 py-3 rounded-lg text-base font-semibold cursor-pointer flex items-center gap-2 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg"
      >
        New Offer
      </button>

      <Dialog
        open={isOpenModal}
        onOpenChange={(open) => !open && setIsOpenModal(false)}
      >
        <DialogContent className="max-h-[95vh] overflow-y-auto rounded-xl">
          <DialogHeader>
            <DialogTitle>New Offer erstellen</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit}>
            <div className="space-y-4">
              {/* Target group */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Target group *
                </label>
                <RadioGroup
                  className="flex flex-row items-center gap-6 text-sm"
                  value={formData.targetGroup || ''}
                  onValueChange={(value) =>
                    setFormData((prev) => ({
                      ...prev,
                      targetGroup: value,
                      insuranceTopic: null, // сброс при смене группы
                    }))
                  }
                >
                  {TARGET_GROUP_OPTIONS.map((o) => (
                    <div key={o.value} className="flex items-center gap-2">
                      <RadioGroupItem
                        value={o.value}
                        id={`target-${o.value}`}
                      />
                      <label
                        htmlFor={`target-${o.value}`}
                        className="cursor-pointer text-sm font-normal text-gray-900"
                      >
                        {o.label}
                      </label>
                    </div>
                  ))}
                </RadioGroup>
              </div>

              {/* Occupational group */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Occupational group *
                </label>
                <Select
                  value={formData.occupationalGroup || undefined}
                  onValueChange={(value) =>
                    setFormData((prev) => ({
                      ...prev,
                      occupationalGroup: value,
                    }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select an option" />
                  </SelectTrigger>
                  <SelectContent>
                    {OCCUPATIONAL_GROUP_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Insurance – Topic */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Insurance – Topic *
                </label>
                <Select
                  value={formData.insuranceTopic || undefined}
                  onValueChange={(value) =>
                    setFormData((prev) => ({ ...prev, insuranceTopic: value }))
                  }
                  disabled={templatesLoading || !formData.targetGroup}
                >
                  <SelectTrigger>
                    <SelectValue
                      placeholder={
                        !formData.targetGroup
                          ? 'First select a target group'
                          : templatesLoading
                            ? 'Loading...'
                            : 'Select insurance type'
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {filteredTemplates.map((t) => (
                      <SelectItem
                        key={t.id}
                        value={t.name}
                        className="capitalize"
                      >
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* The problem */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  The problem *
                </label>
                <Textarea
                  name="problemDescription"
                  placeholder="What problem do we solve for the customer?"
                  value={formData.problemDescription || ''}
                  onChange={handleChange}
                  rows={5}
                  className="resize-none"
                />
              </div>

              {/* The USP */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  The USP *
                </label>
                <Textarea
                  name="solutionDescription"
                  placeholder="Why are you the best advisor for this?"
                  value={formData.solutionDescription || ''}
                  onChange={handleChange}
                  rows={5}
                  className="resize-none"
                />
              </div>
            </div>

            <div className="mt-6 flex flex-row justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsOpenModal(false)}
              >
                Abbrechen
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? 'Saving...' : 'Submit'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};
