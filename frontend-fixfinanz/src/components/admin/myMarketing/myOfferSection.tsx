'use client';

import { MyOfferForm } from '@/types/Form';
import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { AppDispatch, RootState } from '@/redux/store';
import {
  createOfferSubmission,
  fetchMyOfferSubmissions,
} from '@/redux/slices/offerSubmissionsSlice';
import { MyOfferModal } from './myOfferModal';
import { MyOfferTable } from './myOfferTable';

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
  const { mySubmissions, myPagination } = useSelector(
    (state: RootState) => state.offerSubmissions,
  );

  useEffect(() => {
    dispatch(fetchMyOfferSubmissions({ page: 1 }));
  }, [dispatch]);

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
      // error already in Redux state
    }
  };

  const handleMyPageChange = (page: number) => {
    dispatch(fetchMyOfferSubmissions({ page }));
  };

  return (
    <div className=" grid bg-slate-50 font-sans">
      <button
        onClick={() => setIsOpenModal(true)}
        className="bg-[#002d51] w-fit h-fit ml-auto hover:bg-emerald-600 disabled:opacity-50 text-white border-none px-6 py-3 rounded-lg text-base font-semibold cursor-pointer flex items-center gap-2 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg"
      >
        New Offer
      </button>

      <MyOfferTable
        submissions={mySubmissions}
        pagination={myPagination}
        onPageChange={handleMyPageChange}
      />

      <MyOfferModal
        formData={formData}
        setFormData={setFormData}
        isOpenModal={isOpenModal}
        setIsOpenModal={setIsOpenModal}
        handleChange={handleChange}
        handleSubmit={handleSubmit}
      />
    </div>
  );
};
