// no Link needed in this client modal
import React, { useState, useRef, useEffect } from "react";
import { IoClose } from "react-icons/io5";
import { useDispatch, useSelector } from 'react-redux';
import { AppDispatch, RootState } from '@/redux/store';
import { importUsersFromExcel } from '@/redux/slices/usersSlice';
import { toast } from 'react-toastify';
import { fetchStagesByPipeline } from '@/redux/slices/stageSlice';
import { fetchPipelines } from '@/redux/slices/pipelineSlice';

interface ImportContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  pipelineId?: string;
  stageId?: string;
  pipelines: { id: string; name: string }[];
  stages: { id: string; name: string }[];
  onImportComplete?: (stageId?: string, count?: number) => void;
}

const ImportContactModal: React.FC<ImportContactModalProps> = ({
  isOpen,
  pipelines,
  stages,
  onClose,
  onImportComplete,
}) => {
  const dispatch = useDispatch<AppDispatch>();
  const storeStages = useSelector((state: RootState) => state.stage.stages);
  const storePipelines = useSelector((state: RootState) => state.pipeline.pipelines);
  const [pipeline, setPipeline] = useState("");
  const [stage, setStage] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileName, setFileName] = useState("No file chosen");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isImporting, setIsImporting] = useState(false);

  useEffect(() => {
    if (isOpen && storePipelines.length === 0 && (!pipelines || pipelines.length === 0)) {
      dispatch(fetchPipelines());
    }
  }, [isOpen, storePipelines.length, pipelines, dispatch]);

  // Fetch fresh stages when pipeline changes OR when modal opens
  // This ensures latest stages are always available
  useEffect(() => {
    if (pipeline && isOpen) {
      dispatch(fetchStagesByPipeline(pipeline));
    }
  }, [pipeline, dispatch, isOpen]);

  if (!isOpen) return null;
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const selectedFile = e.target.files[0];
      const validTypes = [
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      ];
      if (!validTypes.includes(selectedFile.type) && !selectedFile.name.match(/\.(xls|xlsx)$/i)) {
        toast.error('Invalid file type. Please upload an Excel file (.xlsx or .xls)');
        setFile(null);
        setFileName('No file chosen');
        return;
      }
      setFile(selectedFile);
      setFileName(selectedFile.name);
    } else {
      setFile(null);
      setFileName('No file chosen');
    }
  };

  const handleChooseFile = () => {
    fileInputRef.current?.click();
  };

  const handleDownloadSample = () => {
    const url = "/sample-import-contacts.xls";
    const link = document.createElement("a");
    link.href = url;
    link.download = "sample-import-contacts.xls";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleImport = async () => {
    if (!file || !pipeline || !stage) {
      toast.error("Please select a file, pipeline, and stage.");
      return;
    }
    try {
      setIsImporting(true);
      await dispatch(importUsersFromExcel({ file, pipeline_id: pipeline, stage_id: stage })).unwrap();
      toast.success("Users imported successfully!");
      if (onImportComplete) {
        onImportComplete(stage);
      }
      onClose();
    } catch (error: unknown) {
      toast.error(
        error instanceof Error ? error.message : "Failed to import users."
      );
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg w-full max-w-3xl">
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-xl font-semibold">Import Contact</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-0 m-0 text-gray-500 hover:text-gray-700 bg-transparent hover:bg-transparent border-0 focus:outline-none focus:ring-0"
            aria-label="Close"
          >
            <IoClose size={24} />
          </button>
        </div>

        <div className="p-6 space-y-8">
          <div className="grid grid-cols-2 gap-6">
            <div>
              <label className="block mb-2">Pipelines</label>
              <select
                value={pipeline}
                onChange={(e) => setPipeline(e.target.value)}
                className="w-full p-2 border border-gray-300 rounded"
              >
                <option value="">Select pipeline</option>
                {(storePipelines.length ? storePipelines : pipelines).map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block mb-2">Stages</label>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value)}
                className="w-full p-2 border border-gray-300 rounded"
              >
                <option value="">Select stage</option>
                {(storeStages.length ? storeStages : stages).map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center mb-2">
              <label>Import file (Excel .xlsx/.xls)</label>
              <button
                type="button"
                onClick={handleDownloadSample}
                className="px-3 py-1.5 rounded-lg bg-[#002d51] text-white hover:bg-[#003d61]"
              >
                Download sample file
              </button>
            </div>
            <div className="flex">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                className="hidden"
                accept=".xlsx,.xls"
              />
              <button
                type="button"
                onClick={handleChooseFile}
                className="py-2 px-4 rounded-l border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
              >
                Choose File
              </button>
              <div className="flex-grow border border-gray-300 border-l-0 rounded-r py-2 px-4">
                {fileName}
              </div>
            </div>
          </div>
        </div>

        <div className="p-4 border-t flex justify-between">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded bg-gray-600 text-white hover:bg-gray-700"
          >
            Close
          </button>
          <button
            onClick={handleImport}
            disabled={isImporting}
            className={`px-5 py-2 text-ring-blue-300 ${isImporting ? 'opacity-60 cursor-not-allowed' : ''}`}
          >
            {isImporting ? 'Importing…' : 'Import'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ImportContactModal;
