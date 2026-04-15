import { useState, useEffect } from 'react';
import { IoClose } from 'react-icons/io5';
import { FaEdit, FaTrash } from 'react-icons/fa';
import { Stage } from '@/redux/slices/stageSlice';
import SearchableDropdown from '../common/SearchableDropdown';
import { toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

interface ManageStageModalProps {
  isOpen: boolean;
  onClose: () => void;
  pipelines: Array<{ id: string; name: string }>;
  stages: Stage[];
  onCreateStage: (data: { pipeline_id: string; name: string; color: string; position: number }) => void;
  onUpdateStage: (id: string, data: { name: string; color: string }) => void;
  onDeleteStage: (id: string) => void;
  onReorderStages?: (orderedStages: Stage[]) => void;
  currentPipelineId?: string;
  isLoading?: boolean;
}

export default function ManageStageModal({
  isOpen,
  onClose,
  pipelines,
  stages,
  onCreateStage,
  onUpdateStage,
  onDeleteStage,
  onReorderStages,
  currentPipelineId,
  isLoading = false
}: ManageStageModalProps) {
  const [selectedPipelineId, setSelectedPipelineId] = useState(currentPipelineId || '');
  const [stageName, setStageName] = useState('');
  const [stageColor, setStageColor] = useState('#000000');
  const [editingStage, setEditingStage] = useState<Stage | null>(null);
  const [orderedStages, setOrderedStages] = useState<Stage[]>(stages);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  useEffect(() => {
    if (currentPipelineId) {
      setSelectedPipelineId(currentPipelineId);
    }
  }, [currentPipelineId]);

  useEffect(() => {
    setOrderedStages(stages);
  }, [stages]);

  const handleSubmit = async () => {
    if (!stageName.trim()) {
      toast.error('Please enter a stage name');
      return;
    }

    if (!selectedPipelineId) {
      toast.error('Please select a pipeline');
      return;
    }

    try {
      if (editingStage) {
        await onUpdateStage(editingStage.id, {
          name: stageName,
          color: stageColor
        });
      } else {
        await onCreateStage({
          pipeline_id: selectedPipelineId,
          name: stageName,
          color: stageColor,
          position: orderedStages.length
        });
      }
      resetForm();
    } catch (error) {
      console.error('Error:', error);
    }
  };

  const handleEdit = (stage: Stage) => {
    setEditingStage(stage);
    setStageName(stage.name);
    setStageColor(stage.color);
  };

  const handleDragStart = (index: number) => {
    setDraggedIndex(index);
    setDragOverIndex(null);
  };

  const handleDrop = (targetIndex: number) => {
    if (draggedIndex === null || draggedIndex === targetIndex) {
      setDragOverIndex(null);
      return;
    }

    setOrderedStages((prev) => {
      const updated = [...prev];
      const [moved] = updated.splice(draggedIndex, 1);
      updated.splice(targetIndex, 0, moved);

      if (onReorderStages) {
        onReorderStages(updated);
      }

      return updated;
    });

    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleDelete = async (id: string) => {
    await onDeleteStage(id);
  };

  const resetForm = () => {
    setEditingStage(null);
    setStageName('');
    setStageColor('#000000');
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg w-full max-w-2xl p-6">
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-semibold">Stage verwalten</h2>
          <button
            onClick={onClose}
            className="text-black bg-transparent border-0 hover:text-gray-700"
          >
            <IoClose size={34} />
          </button>
        </div>

        {/* Form */}
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <SearchableDropdown
                label="Pipeline"
                showSearchbar={false}
                options={pipelines.map((p) => ({ value: p.id, label: p.name }))}
                value={selectedPipelineId}
                onChange={(value) => setSelectedPipelineId(value)}
                placeholder="Choose Pipeline"
                disabled={!!currentPipelineId || isLoading}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Stage Name
              </label>
              <input
                type="text"
                value={stageName}
                onChange={(e) => setStageName(e.target.value)}
                placeholder="Name eingeben"
                className="w-full p-2 border border-gray-300 rounded focus:ring-blue-500 focus:border-blue-500"
                disabled={isLoading}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Farbe
            </label>
            <input
              type="color"
              value={stageColor}
              onChange={(e) => setStageColor(e.target.value)}
              className="w-full h-10 p-1 border border-gray-300 rounded"
              disabled={isLoading}
            />
          </div>

          <button
            onClick={handleSubmit}
            disabled={isLoading}
            className={`w-full bg-green-600 text-white py-2 px-4 rounded hover:bg-green-700 flex items-center justify-center ${
              isLoading ? 'opacity-75 cursor-not-allowed' : ''
            }`}
          >
            {isLoading ? (
              <>
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                {editingStage ? 'Updating...' : 'Creating...'}
              </>
            ) : (
              editingStage ? 'Aktualisieren' : 'Erstellen'
            )}
          </button>
        </div>

        {/* Stages table with drag-and-drop */}
        <div className="mt-6">
          <table className="min-w-full divide-y divide-gray-200">
            <thead>
              <tr>
                <th className="px-4 py-2 text-left">Nr.</th>
                <th className="px-4 py-2 text-left">Stage Name</th>
                <th className="px-4 py-2 text-left">Farbe</th>
                <th className="px-4 py-2 text-left">Aktion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {orderedStages.map((stage, index) => {
                const isDragged = draggedIndex === index;
                const isDragOver = dragOverIndex === index;

                return (
                  <tr
                    key={stage.id}
                    draggable={orderedStages.length > 1}
                    onDragStart={() => handleDragStart(index)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (draggedIndex !== null && draggedIndex !== index) {
                        setDragOverIndex(index);
                      }
                    }}
                    onDragLeave={() => {
                      if (dragOverIndex === index) {
                        setDragOverIndex(null);
                      }
                    }}
                    onDrop={() => handleDrop(index)}
                    className={`${
                      isDragged ? 'bg-gray-100 opacity-80' : ''
                    } ${
                      isDragOver && !isDragged ? 'ring-2 ring-blue-400/50' : ''
                    } transition-colors duration-150`}
                  >
                    <td className="px-4 py-2">{index + 1}</td>
                    <td className="px-4 py-2">{stage.name}</td>
                    <td className="px-4 py-2">
                      <div
                        className="w-6 h-6 rounded"
                        style={{ backgroundColor: stage.color }}
                      />
                    </td>
                    <td className="px-4 py-2">
                      <div className="flex space-x-2">
                        <button
                          onClick={() => handleEdit(stage)}
                          disabled={isLoading}
                          className={`text-blue-600 bg-transparent border-0 hover:text-blue-800 ${
                            isLoading ? 'opacity-50 cursor-not-allowed' : ''
                          }`}
                        >
                          <FaEdit size={34} />
                        </button>
                        <button
                          onClick={() => handleDelete(stage.id)}
                          disabled={isLoading}
                          className={`text-red-600 bg-transparent border-0 hover:text-red-800 ${
                            isLoading ? 'opacity-50 cursor-not-allowed' : ''
                          }`}
                        >
                          <FaTrash size={30} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
