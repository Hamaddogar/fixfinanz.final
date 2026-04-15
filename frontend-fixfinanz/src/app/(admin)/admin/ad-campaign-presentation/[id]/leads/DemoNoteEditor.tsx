'use client';

import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';

interface DemoNoteEditorProps {
  leadId: string;
  leadName: string;
  onNoteSaved?: () => void;
}

const DemoNoteEditor: React.FC<DemoNoteEditorProps> = ({
  leadId,
  leadName,
  onNoteSaved,
}) => {
  const [noteContent, setNoteContent] = useState('');
  const [existingNotes, setExistingNotes] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [fetchingNotes, setFetchingNotes] = useState(true);

  useEffect(() => {
    fetchNotes();
  }, [leadId]);

  const fetchNotes = async () => {
    setFetchingNotes(true);
    try {
      // Demo mode: get notes from localStorage
      const notesKey = `demo_notes_${leadId}`;
      const savedNotes = localStorage.getItem(notesKey);
      if (savedNotes) {
        setExistingNotes(JSON.parse(savedNotes));
      } else {
        setExistingNotes([]);
      }
    } catch (error) {
      console.error('Error fetching notes:', error);
      setExistingNotes([]);
    } finally {
      setFetchingNotes(false);
    }
  };

  const handleSaveNote = async () => {
    if (!noteContent.trim()) {
      toast.error('Please enter a note');
      return;
    }

    setLoading(true);
    
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 500));
    
    try {
      // Demo mode: save to localStorage
      const notesKey = `demo_notes_${leadId}`;
      const savedNotes = localStorage.getItem(notesKey);
      const notes = savedNotes ? JSON.parse(savedNotes) : [];
      
      const newNote = {
        id: `note-${Date.now()}`,
        user_id: leadId,
        note_content: noteContent,
        created_at: new Date().toISOString(),
        created_by: 'Demo User',
      };
      
      notes.unshift(newNote);
      localStorage.setItem(notesKey, JSON.stringify(notes));

      toast.success('Note saved successfully! (Demo Mode)');
      setNoteContent('');
      await fetchNotes();

      if (onNoteSaved) {
        onNoteSaved();
      }
    } catch (error: any) {
      console.error('Error saving note:', error);
      toast.error('Failed to save note');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    if (!confirm('Are you sure you want to delete this note?')) {
      return;
    }

    try {
      // Demo mode: delete from localStorage
      const notesKey = `demo_notes_${leadId}`;
      const savedNotes = localStorage.getItem(notesKey);
      if (savedNotes) {
        const notes = JSON.parse(savedNotes);
        const filteredNotes = notes.filter((note: any) => note.id !== noteId);
        localStorage.setItem(notesKey, JSON.stringify(filteredNotes));
      }

      toast.success('Note deleted successfully! (Demo Mode)');
      await fetchNotes();
    } catch (error) {
      console.error('Error deleting note:', error);
      toast.error('Failed to delete note');
    }
  };

  return (
    <div className="space-y-4">
      {/* Note Editor */}
      <div className="bg-gray-50 p-6 rounded-lg">
        <h3 className="text-lg font-semibold mb-4">Add Note for {leadName}</h3>

        <div className="mb-4">
          <label className="block text-sm text-gray-600 mb-1">
            Note Content <span className="text-red-500">*</span>
          </label>
          <textarea
            className="w-full p-3 border rounded focus:ring-2 focus:ring-[#002D51] focus:border-transparent"
            rows={6}
            placeholder="Write your note here..."
            value={noteContent}
            onChange={(e) => setNoteContent(e.target.value)}
          />
        </div>

        <div className="flex justify-end">
          <button
            onClick={handleSaveNote}
            disabled={loading}
            className={`px-6 py-2 rounded text-white transition-colors ${
              loading
                ? 'bg-gray-400 cursor-not-allowed'
                : 'bg-[#002D51] hover:bg-[#003D71]'
            }`}
          >
            {loading ? 'Saving...' : 'Save Note'}
          </button>
        </div>
      </div>

      {/* Existing Notes */}
      <div className="bg-white rounded-lg">
        <h3 className="text-lg font-semibold mb-4 px-4 pt-4">Previous Notes</h3>

        {fetchingNotes ? (
          <div className="p-4 text-center text-gray-500">Loading notes...</div>
        ) : existingNotes.length === 0 ? (
          <div className="p-4 text-center text-gray-500">
            No notes yet. Add your first note above!
          </div>
        ) : (
          <div className="space-y-3 p-4">
            {existingNotes.map((note) => (
              <div
                key={note.id}
                className="bg-gray-50 p-4 rounded border border-gray-200"
              >
                <div className="flex justify-between items-start mb-2">
                  <div className="text-xs text-gray-500">
                    {new Date(note.created_at).toLocaleString('en-US', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                  <button
                    onClick={() => handleDeleteNote(note.id)}
                    className="text-red-600 hover:text-red-800 text-sm"
                    title="Delete note"
                  >
                    Delete
                  </button>
                </div>
                <div className="text-gray-800 whitespace-pre-wrap">
                  {note.note_content}
                </div>
                {note.created_by && (
                  <div className="text-xs text-gray-500 mt-2">
                    By: {note.created_by}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default DemoNoteEditor;
