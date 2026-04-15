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
import {
  OCCUPATIONAL_GROUP_OPTIONS,
  TARGET_GROUP_OPTIONS,
} from './myOfferSection';
import { AppDispatch, RootState } from '@/redux/store';
import { useDispatch, useSelector } from 'react-redux';
import { useEffect, useMemo } from 'react';
import { fetchInsurancePolicyTemplates } from '@/redux/slices/offerSubmissionsSlice';

export const MyOfferModal = ({
  formData,
  setFormData,
  handleSubmit,
  handleChange,
  isOpenModal,
  setIsOpenModal,
}: {
  formData: MyOfferForm;
  setFormData: React.Dispatch<React.SetStateAction<MyOfferForm>>;
  handleSubmit: (e: React.FormEvent) => Promise<void>;
  handleChange: (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => void;
  isOpenModal: boolean;
  setIsOpenModal: React.Dispatch<React.SetStateAction<boolean>>;
}) => {
  const dispatch = useDispatch<AppDispatch>();
  const { loading, insuranceTemplates, templatesLoading } = useSelector(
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

    useEffect(() => {
      dispatch(fetchInsurancePolicyTemplates());
    }, [dispatch]);

  return (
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
                    <RadioGroupItem value={o.value} id={`target-${o.value}`} />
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
  );
};
