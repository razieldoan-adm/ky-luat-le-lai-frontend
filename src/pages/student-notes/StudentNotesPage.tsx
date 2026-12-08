import { useEffect, useMemo, useState } from 'react';
import api from '../../api/api';
import useAcademicWeeks from '../../types/useAcademicWeeks';

import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  MenuItem,
  Paper,
  Snackbar,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';

import {
  Add,
  Delete,
  Edit,
  FileDownload,
  Notes,
  Save,
  Search,
  Settings,
  Close,
} from '@mui/icons-material';

import * as XLSX from 'xlsx';

// ==============================
// INTERFACES
// ==============================

interface StudentSuggestion {
  _id: string;
  name: string;
  className: string;
}

interface ClassOption {
  _id: string;
  className: string;
  teacher: string;
}

interface SelectedStudent {
  _id: string;
  name: string;
  className: string;
}

interface NoteEntry {
  _id: string;
  date: string;
  content: string;
  createdAt?: string;
}

interface StudentNote {
  _id: string;
  studentId: string;
  studentName: string;
  className: string;
  academicYear: string;
  weekNumber: number;
  entries: NoteEntry[];
}

interface StudentNoteTemplate {
  _id: string;
  content: string;
  active: boolean;
}

interface AcademicWeek {
  _id: string;
  weekNumber: number;
  startDate: string;
  endDate: string;
  academicYear: string;
}

// ==============================
// DATE HELPERS
// ==============================

const getLocalDateString = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const addDaysToDateString = (dateString: string, days: number) => {
  const [year, month, day] = dateString.slice(0, 10).split('-').map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + days);
  return getLocalDateString(date);
};

const formatDate = (dateString: string) => {
  if (!dateString) return '';
  const [year, month, day] = dateString.slice(0, 10).split('-');
  return `${day}/${month}/${year}`;
};

// ==============================
// MAIN COMPONENT
// ==============================

export default function StudentNotesPage() {
  // Tuáº§n há»c: dÃ¹ng hook hiá»‡n cÃ³, khÃ´ng tá»± tÃ­nh tuáº§n hiá»‡n táº¡i
  const {
    weeks,
    currentWeek,
    selectedWeek,
    setSelectedWeek,
  } = useAcademicWeeks();

  const academicWeeks = weeks as AcademicWeek[];
  const selectedWeekInfo = useMemo(
    () =>
      academicWeeks.find(
        (week) => Number(week.weekNumber) === Number(selectedWeek)
      ),
    [academicWeeks, selectedWeek]
  );

  // TÃ¬m vÃ  chá»n há»c sinh
  const [name, setName] = useState('');
  const [className, setClassName] = useState('');
  const [classOptions, setClassOptions] = useState<ClassOption[]>([]);
  const [suggestions, setSuggestions] = useState<StudentSuggestion[]>([]);
  const [selectedStudents, setSelectedStudents] = useState<SelectedStudent[]>([]);

  // Ná»™i dung ghi nháº­n
  const [note, setNote] = useState('');
  const [noteDate, setNoteDate] = useState(getLocalDateString());
  const [selectedTemplate, setSelectedTemplate] = useState('');

  // Dá»¯ liá»‡u theo tuáº§n
  const [notes, setNotes] = useState<StudentNote[]>([]);
  const [templates, setTemplates] = useState<StudentNoteTemplate[]>([]);

  // Tráº¡ng thÃ¡i táº£i/lÆ°u
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // TÃ¬m kiáº¿m trong báº£ng
  const [recordSearch, setRecordSearch] = useState('');

  // Sá»­a má»™t ghi chÃº con
  const [editingNote, setEditingNote] = useState<StudentNote | null>(null);
  const [editingEntryId, setEditingEntryId] = useState('');
  const [editText, setEditText] = useState('');
  const [editDate, setEditDate] = useState('');

  // Quáº£n lÃ½ ghi chÃº máº«u
  const [templateDialogOpen, setTemplateDialogOpen] = useState(false);
  const [templateEditId, setTemplateEditId] = useState('');
  const [templateDraft, setTemplateDraft] = useState('');
  const [templateSaving, setTemplateSaving] = useState(false);

  // ThÃ´ng bÃ¡o
  const [message, setMessage] = useState('');
  const [severity, setSeverity] = useState<'success' | 'error'>('success');
  const [snackbarOpen, setSnackbarOpen] = useState(false);

  const showMessage = (
    text: string,
    type: 'success' | 'error' = 'success'
  ) => {
    setMessage(text);
    setSeverity(type);
    setSnackbarOpen(true);
  };

  // ==============================
  // LOAD DATA
  // ==============================

  const fetchNotes = async () => {
    if (!selectedWeekInfo) {
      setNotes([]);
      return;
    }

    try {
      setLoading(true);
      const params = new URLSearchParams({
        academicYear: selectedWeekInfo.academicYear,
        weekNumber: String(selectedWeekInfo.weekNumber),
      });

      const res = await api.get(
        `/api/student-notes-weekly?${params.toString()}`
      );
      setNotes(Array.isArray(res.data) ? res.data : []);
    } catch (error) {
      console.error('Lá»—i láº¥y ghi chÃº theo tuáº§n:', error);
      setNotes([]);
      showMessage('KhÃ´ng thá»ƒ táº£i danh sÃ¡ch ghi chÃº theo tuáº§n', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchTemplates = async () => {
    try {
      const res = await api.get('/api/student-note-templates?all=true');
      setTemplates(Array.isArray(res.data) ? res.data : []);
    } catch (error) {
      console.error('Lá»—i láº¥y ghi chÃº máº«u:', error);
      showMessage('KhÃ´ng thá»ƒ táº£i danh má»¥c ghi chÃº máº«u', 'error');
    }
  };

  const fetchClasses = async () => {
    try {
      const res = await api.get('/api/classes/with-teacher');
      setClassOptions(Array.isArray(res.data) ? res.data : []);
    } catch (error) {
      console.error('Lá»—i láº¥y danh sÃ¡ch lá»›p:', error);
    }
  };

  useEffect(() => {
    fetchTemplates();
    fetchClasses();
  }, []);

  useEffect(() => {
    if (selectedWeekInfo) {
      fetchNotes();
    } else {
      setNotes([]);
    }
    // Chá»‰ táº£i láº¡i khi tuáº§n Ä‘Æ°á»£c chá»n thay Ä‘á»•i hoáº·c danh sÃ¡ch tuáº§n Ä‘Æ°á»£c táº£i xong.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedWeekInfo?._id]);

  // ==============================
  // WEEK DAYS: THá»¨ 2 Äáº¾N THá»¨ 6
  // Giáº£ Ä‘á»‹nh startDate cá»§a AcademicWeek lÃ  thá»© Hai.
  // ==============================

  const weekDays = useMemo(() => {
    if (!selectedWeekInfo) return [];

    return Array.from({ length: 5 }, (_, index) => {
      const date = addDaysToDateString(selectedWeekInfo.startDate, index);
      return {
        date,
        label: `Thá»© ${index + 2}`,
      };
    });
  }, [selectedWeekInfo]);

  // ==============================
  // SEARCH STUDENTS
  // ==============================

  useEffect(() => {
    if (!name.trim() && !className.trim()) {
      setSuggestions([]);
      return;
    }

    const timeout = setTimeout(async () => {
      try {
        const params = new URLSearchParams();

        if (name.trim()) {
          params.append('name', name.trim());
          params.append(
            'normalizedName',
            name.trim()
              .normalize('NFD')
              .replace(/[\u0300-\u036f]/g, '')
              .replace(/Ä‘/g, 'd')
              .replace(/Ä/g, 'D')
              .toLowerCase()
          );
        }

        if (className.trim()) {
          params.append('className', className.trim());
        }

        const res = await api.get(
          `/api/students/search?${params.toString()}`
        );

        const result: StudentSuggestion[] = Array.isArray(res.data)
          ? res.data
          : [];

        const selectedIds = new Set(selectedStudents.map((s) => s._id));
        setSuggestions(result.filter((student) => !selectedIds.has(student._id)));
      } catch (error) {
        console.error('Lá»—i tÃ¬m há»c sinh:', error);
        setSuggestions([]);
      }
    }, 300);

    return () => clearTimeout(timeout);
  }, [name, className, selectedStudents]);

  const handleSelectStudent = (student: StudentSuggestion) => {
    setSelectedStudents((prev) => {
      if (prev.some((item) => item._id === student._id)) return prev;
      return [
        ...prev,
        {
          _id: student._id,
          name: student.name,
          className: student.className,
        },
      ];
    });

    setName('');
    setSuggestions([]);
  };

  const handleRemoveStudent = (id: string) => {
    setSelectedStudents((prev) => prev.filter((student) => student._id !== id));
  };

  // ==============================
  // SELECT TEMPLATE
  // ==============================

  const handleTemplateChange = (id: string) => {
    setSelectedTemplate(id);
    if (!id) return;

    const template = templates.find((item) => item._id === id);
    if (template) setNote(template.content);
  };

  // ==============================
  // CREATE NOTE
  // ==============================

  const handleSaveNote = async () => {
    if (selectedStudents.length === 0) {
      showMessage('Vui lÃ²ng chá»n Ã­t nháº¥t má»™t há»c sinh', 'error');
      return;
    }

    if (!note.trim()) {
      showMessage('Vui lÃ²ng nháº­p ná»™i dung ghi chÃº', 'error');
      return;
    }

    if (!selectedWeekInfo) {
      showMessage('Vui lÃ²ng chá»n tuáº§n há»c', 'error');
      return;
    }

    const weekStart = selectedWeekInfo.startDate.slice(0, 10);
    const weekEnd = selectedWeekInfo.endDate.slice(0, 10);

    if (noteDate < weekStart || noteDate > weekEnd) {
      showMessage('NgÃ y ghi nháº­n khÃ´ng thuá»™c tuáº§n Ä‘ang chá»n', 'error');
      return;
    }

    try {
      setSaving(true);

      await api.post('/api/student-notes-weekly', {
        studentIds: selectedStudents.map((student) => student._id),
        note: note.trim(),
        date: noteDate,
        academicYear: selectedWeekInfo.academicYear,
        weekNumber: Number(selectedWeekInfo.weekNumber),
      });

      showMessage('ÄÃ£ lÆ°u ghi nháº­n thÃ nh cÃ´ng');
      setSelectedStudents([]);
      setName('');
      setNote('');
      setSelectedTemplate('');
      setSuggestions([]);

      await fetchNotes();
    } catch (error: any) {
      console.error('Lá»—i lÆ°u ghi chÃº:', error);
      showMessage(
        error.response?.data?.message || 'KhÃ´ng thá»ƒ lÆ°u ghi chÃº',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  // ==============================
  // EDIT / DELETE ONE ENTRY
  // ==============================

  const handleOpenEdit = (item: StudentNote, entry: NoteEntry) => {
    setEditingNote(item);
    setEditingEntryId(entry._id);
    setEditText(entry.content);
    setEditDate(entry.date.slice(0, 10));
  };

  const handleUpdateNote = async () => {
    if (!editingNote || !editingEntryId) return;

    if (!editText.trim()) {
      showMessage('Ná»™i dung ghi chÃº khÃ´ng Ä‘Æ°á»£c Ä‘á»ƒ trá»‘ng', 'error');
      return;
    }

    if (!selectedWeekInfo) {
      showMessage('KhÃ´ng tÃ¬m tháº¥y thÃ´ng tin tuáº§n há»c', 'error');
      return;
    }

    const weekStart = selectedWeekInfo.startDate.slice(0, 10);
    const weekEnd = selectedWeekInfo.endDate.slice(0, 10);

    if (editDate < weekStart || editDate > weekEnd) {
      showMessage('NgÃ y ghi nháº­n khÃ´ng thuá»™c tuáº§n Ä‘ang chá»n', 'error');
      return;
    }

    try {
      await api.put(
        `/api/student-notes-weekly/${editingNote._id}/entries/${editingEntryId}`,
        {
          note: editText.trim(),
          date: editDate,
        }
      );

      showMessage('ÄÃ£ cáº­p nháº­t ghi chÃº');
      setEditingNote(null);
      setEditingEntryId('');
      await fetchNotes();
    } catch (error: any) {
      console.error('Lá»—i cáº­p nháº­t ghi chÃº:', error);
      showMessage(
        error.response?.data?.message || 'KhÃ´ng thá»ƒ cáº­p nháº­t ghi chÃº',
        'error'
      );
    }
  };

  const handleDeleteNote = async (weeklyId: string, entryId: string) => {
    const confirmed = window.confirm(
      'Báº¡n cÃ³ cháº¯c cháº¯n muá»‘n xÃ³a ná»™i dung ghi nháº­n nÃ y?'
    );
    if (!confirmed) return;

    try {
      await api.delete(
        `/api/student-notes-weekly/${weeklyId}/entries/${entryId}`
      );
      showMessage('ÄÃ£ xÃ³a ghi nháº­n');
      await fetchNotes();
    } catch (error) {
      console.error('Lá»—i xÃ³a ghi chÃº:', error);
      showMessage('KhÃ´ng thá»ƒ xÃ³a ghi chÃº', 'error');
    }
  };

  // ==============================
  // TEMPLATE MANAGEMENT
  // ==============================

  const handleOpenTemplateDialog = () => {
    setTemplateEditId('');
    setTemplateDraft('');
    setTemplateDialogOpen(true);
  };

  const handleEditTemplate = (template: StudentNoteTemplate) => {
    setTemplateEditId(template._id);
    setTemplateDraft(template.content);
    setTemplateDialogOpen(true);
  };

  const handleSaveTemplate = async () => {
    if (!templateDraft.trim()) {
      showMessage('Vui lÃ²ng nháº­p ná»™i dung máº«u', 'error');
      return;
    }

    try {
      setTemplateSaving(true);

      if (templateEditId) {
        await api.put(`/api/student-note-templates/${templateEditId}`, {
          content: templateDraft.trim(),
        });
        showMessage('ÄÃ£ cáº­p nháº­t ná»™i dung máº«u');
      } else {
        await api.post('/api/student-note-templates', {
          content: templateDraft.trim(),
        });
        showMessage('ÄÃ£ thÃªm ná»™i dung máº«u');
      }

      setTemplateDialogOpen(false);
      setTemplateDraft('');
      setTemplateEditId('');
      await fetchTemplates();
    } catch (error: any) {
      console.error('Lá»—i lÆ°u máº«u:', error);
      showMessage(
        error.response?.data?.message || 'KhÃ´ng thá»ƒ lÆ°u máº«u',
        'error'
      );
    } finally {
      setTemplateSaving(false);
    }
  };

  const handleToggleTemplate = async (template: StudentNoteTemplate) => {
    try {
      await api.put(`/api/student-note-templates/${template._id}`, {
        active: !template.active,
      });

      showMessage(
        template.active ? 'ÄÃ£ táº¯t ná»™i dung máº«u' : 'ÄÃ£ báº­t ná»™i dung máº«u'
      );
      await fetchTemplates();
    } catch (error) {
      console.error('Lá»—i thay Ä‘á»•i tráº¡ng thÃ¡i:', error);
      showMessage('KhÃ´ng thá»ƒ thay Ä‘á»•i tráº¡ng thÃ¡i máº«u', 'error');
    }
  };

  const handleDeleteTemplate = async (id: string) => {
    const confirmed = window.confirm('Báº¡n cÃ³ cháº¯c cháº¯n muá»‘n xÃ³a ghi chÃº máº«u nÃ y?');
    if (!confirmed) return;

    try {
      await api.delete(`/api/student-note-templates/${id}`);
      showMessage('ÄÃ£ xÃ³a ná»™i dung máº«u');
      await fetchTemplates();
    } catch (error) {
      console.error('Lá»—i xÃ³a máº«u:', error);
      showMessage('KhÃ´ng thá»ƒ xÃ³a ghi chÃº máº«u', 'error');
    }
  };

  // ==============================
  // FILTER / EXPORT
  // ==============================

  const filteredNotes = useMemo(() => {
    const keyword = recordSearch.trim().toLowerCase();

    return notes
      .filter((student) => {
        if (!keyword) return true;

        return (
          student.studentName.toLowerCase().includes(keyword) ||
          student.className.toLowerCase().includes(keyword) ||
          student.entries.some((entry) =>
            entry.content.toLowerCase().includes(keyword)
          )
        );
      })
      .filter((student) => student.entries.length > 0)
      .sort((a, b) => {
        const classCompare = a.className.localeCompare(b.className, 'vi');
        return classCompare || a.studentName.localeCompare(b.studentName, 'vi');
      });
  }, [notes, recordSearch]);

  const totalEntries = filteredNotes.reduce(
    (total, student) => total + student.entries.length,
    0
  );

  const handleExportExcel = () => {
    if (filteredNotes.length === 0) {
      showMessage('KhÃ´ng cÃ³ dá»¯ liá»‡u Ä‘á»ƒ xuáº¥t Excel', 'error');
      return;
    }

    const rows: Record<string, string | number>[] = [];

    filteredNotes.forEach((student, index) => {
      const row: Record<string, string | number> = {
        STT: index + 1,
        'Há» tÃªn há»c sinh': student.studentName,
        Lá»›p: student.className,
      };

      weekDays.forEach((day) => {
        row[`${day.label} (${formatDate(day.date)})`] = student.entries
          .filter((entry) => entry.date.slice(0, 10) === day.date)
          .map((entry) => entry.content)
          .join('\n');
      });

      rows.push(row);
    });

    const worksheet = XLSX.utils.json_to_sheet(rows);
    worksheet['!cols'] = [
      { wch: 8 },
      { wch: 30 },
      { wch: 12 },
      ...weekDays.map(() => ({ wch: 38 })),
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Ghi chÃº tuáº§n');

    XLSX.writeFile(
      workbook,
      `Ghi_chu_tuan_${selectedWeekInfo?.weekNumber ?? 'NA'}.xlsx`
    );

    showMessage('ÄÃ£ xuáº¥t file Excel');
  };

  // ==============================
  // RENDER
  // ==============================

  return (
    <Box sx={{ width: '100%', maxWidth: 1500, mx: 'auto', pb: 5 }}>
      {/* HEADER */}
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        spacing={2}
        sx={{ mb: 3 }}
      >
        <Box>
          <Typography variant="h5" fontWeight="bold">
            <Notes sx={{ verticalAlign: 'middle', mr: 1 }} />
            Ghi nháº­n há»c sinh
          </Typography>
          <Typography color="text.secondary" variant="body2">
            Theo dÃµi ghi nháº­n theo tá»«ng tuáº§n há»c; dá»¯ liá»‡u cÃ¡c tuáº§n Ä‘Æ°á»£c lÆ°u riÃªng.
          </Typography>
        </Box>

        <Button
          variant="outlined"
          startIcon={<Settings />}
          onClick={handleOpenTemplateDialog}
        >
          Quáº£n lÃ½ ghi chÃº máº«u
        </Button>
      </Stack>

      {/* CREATE NOTE */}
      <Paper sx={{ p: { xs: 2, sm: 3 }, mb: 3 }} elevation={2}>
        <Typography variant="h6" fontWeight="bold" gutterBottom>
          1. Táº¡o ghi nháº­n má»›i
        </Typography>
        <Divider sx={{ mb: 2 }} />

        <Stack spacing={2}>
          <TextField
            select
            label="Lá»c theo lá»›p"
            value={className}
            onChange={(event) => setClassName(event.target.value)}
            fullWidth
          >
            <MenuItem value="">Táº¥t cáº£ cÃ¡c lá»›p</MenuItem>
            {classOptions.map((cls) => (
              <MenuItem key={cls._id} value={cls.className}>
                {cls.className}{cls.teacher ? ` â€” ${cls.teacher}` : ''}
              </MenuItem>
            ))}
          </TextField>

          <TextField
            label="TÃ¬m há»c sinh theo tÃªn"
            placeholder="Nháº­p tÃªn há»c sinh..."
            value={name}
            onChange={(event) => setName(event.target.value)}
            fullWidth
            InputProps={{
              startAdornment: <Search sx={{ mr: 1, color: 'action.active' }} />,
            }}
          />

          {suggestions.length > 0 && (
            <Paper variant="outlined" sx={{ maxHeight: 240, overflowY: 'auto' }}>
              {suggestions.map((student) => (
                <Box
                  key={student._id}
                  onClick={() => handleSelectStudent(student)}
                  sx={{
                    px: 2,
                    py: 1.5,
                    cursor: 'pointer',
                    borderBottom: '1px solid',
                    borderColor: 'divider',
                    '&:hover': { bgcolor: 'action.hover' },
                  }}
                >
                  <Typography fontWeight="medium">{student.name}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    Lá»›p: {student.className}
                  </Typography>
                </Box>
              ))}
            </Paper>
          )}

          <Box>
            <Typography fontWeight="bold" mb={1}>
              Há»c sinh Ä‘Ã£ chá»n ({selectedStudents.length})
            </Typography>

            {selectedStudents.length === 0 ? (
              <Typography color="text.secondary" variant="body2">
                ChÆ°a chá»n há»c sinh.
              </Typography>
            ) : (
              <Stack direction="row" flexWrap="wrap" gap={1}>
                {selectedStudents.map((student) => (
                  <Chip
                    key={student._id}
                    label={`${student.name} (${student.className})`}
                    onDelete={() => handleRemoveStudent(student._id)}
                    color="primary"
                    variant="outlined"
                  />
                ))}
              </Stack>
            )}

            {selectedStudents.length > 0 && (
              <Button
                size="small"
                color="error"
                sx={{ mt: 1 }}
                onClick={() => setSelectedStudents([])}
              >
                XÃ³a táº¥t cáº£ há»c sinh Ä‘Ã£ chá»n
              </Button>
            )}
          </Box>

          <Divider />

          <TextField
            select
            label="Chá»n ná»™i dung ghi chÃº máº«u (khÃ´ng báº¯t buá»™c)"
            value={selectedTemplate}
            onChange={(event) => handleTemplateChange(event.target.value)}
            fullWidth
          >
            <MenuItem value="">-- Nháº­p ná»™i dung thá»§ cÃ´ng --</MenuItem>
            {templates.filter((item) => item.active).map((template) => (
              <MenuItem key={template._id} value={template._id}>
                {template.content}
              </MenuItem>
            ))}
          </TextField>

          <TextField
            label="NgÃ y ghi nháº­n"
            type="date"
            value={noteDate}
            onChange={(event) => setNoteDate(event.target.value)}
            fullWidth
            InputLabelProps={{ shrink: true }}
            helperText={
              selectedWeekInfo
                ? `Tuáº§n ${selectedWeekInfo.weekNumber}: ${formatDate(selectedWeekInfo.startDate)} â€“ ${formatDate(selectedWeekInfo.endDate)}`
                : 'Chá»n tuáº§n há»c trÆ°á»›c khi ghi nháº­n'
            }
          />

          <TextField
            label="Ná»™i dung ghi chÃº"
            placeholder="Nháº­p ná»™i dung cáº§n ghi nháº­n..."
            value={note}
            onChange={(event) => {
              setNote(event.target.value);
              setSelectedTemplate('');
            }}
            fullWidth
            multiline
            minRows={4}
            maxRows={10}
          />

          <Typography variant="caption" color="text.secondary">
            CÃ³ thá»ƒ sá»­a ná»™i dung sau khi chá»n máº«u. Viá»‡c chá»‰nh sá»­a khÃ´ng lÃ m thay Ä‘á»•i máº«u Ä‘Ã£ lÆ°u.
          </Typography>

          <Button
            variant="contained"
            size="large"
            startIcon={<Save />}
            onClick={handleSaveNote}
            disabled={
              saving ||
              !selectedWeekInfo ||
              selectedStudents.length === 0 ||
              !note.trim()
            }
          >
            {saving ? 'Äang lÆ°u...' : 'LÆ°u ghi nháº­n'}
          </Button>
        </Stack>
      </Paper>

      {/* WEEKLY TABLE */}
      <Paper sx={{ p: { xs: 2, sm: 3 } }} elevation={2}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', sm: 'center' }}
          spacing={2}
          sx={{ mb: 2 }}
        >
          <Box>
            <Typography variant="h6" fontWeight="bold">
              2. Báº£ng ghi nháº­n theo tuáº§n
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {filteredNotes.length} há»c sinh Â· {totalEntries} ná»™i dung ghi nháº­n
              {currentWeek ? ` Â· Tuáº§n hiá»‡n táº¡i: ${currentWeek}` : ''}
            </Typography>
          </Box>

          <Button
            variant="contained"
            color="success"
            startIcon={<FileDownload />}
            onClick={handleExportExcel}
            disabled={filteredNotes.length === 0}
          >
            Xuáº¥t Excel
          </Button>
        </Stack>

        <TextField
          select
          label="Chá»n tuáº§n há»c"
          value={selectedWeek === '' ? '' : String(selectedWeek)}
          onChange={(event) => setSelectedWeek(
            event.target.value === '' ? '' : Number(event.target.value)
          )}
          fullWidth
          sx={{ mb: 2 }}
        >
          <MenuItem value="">-- Chá»n tuáº§n há»c --</MenuItem>
          {academicWeeks.map((week) => (
            <MenuItem
              key={week._id}
              value={String(week.weekNumber)}
            >
              Tuáº§n {week.weekNumber} ({formatDate(week.startDate)} â€“ {formatDate(week.endDate)})
              {' Â· '}
              {week.academicYear}
            </MenuItem>
          ))}
        </TextField>

        <TextField
          fullWidth
          size="small"
          placeholder="TÃ¬m theo tÃªn há»c sinh, lá»›p hoáº·c ná»™i dung..."
          value={recordSearch}
          onChange={(event) => setRecordSearch(event.target.value)}
          sx={{ mb: 2 }}
        />

        {!selectedWeekInfo ? (
          <Typography color="text.secondary" textAlign="center" sx={{ py: 4 }}>
            Vui lÃ²ng chá»n tuáº§n há»c Ä‘á»ƒ xem báº£ng ghi nháº­n.
          </Typography>
        ) : loading ? (
          <Box sx={{ textAlign: 'center', py: 4 }}>
            <CircularProgress />
          </Box>
        ) : filteredNotes.length === 0 ? (
          <Typography color="text.secondary" textAlign="center" sx={{ py: 4 }}>
            Tuáº§n nÃ y chÆ°a cÃ³ dá»¯ liá»‡u ghi nháº­n.
          </Typography>
        ) : (
          <TableContainer sx={{ overflowX: 'auto' }}>
            <Table size="small" sx={{ minWidth: 1050 }}>
              <TableHead>
                <TableRow sx={{ bgcolor: '#eeeeee' }}>
                  <TableCell width={55}>STT</TableCell>
                  <TableCell sx={{ minWidth: 190 }}>Há»c sinh / Lá»›p</TableCell>
                  {weekDays.map((day) => (
                    <TableCell key={day.date} sx={{ minWidth: 175 }}>
                      <Typography fontWeight="bold">{day.label}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {formatDate(day.date)}
                      </Typography>
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>

              <TableBody>
                {filteredNotes.map((student, index) => (
                  <TableRow key={student._id} hover>
                    <TableCell>{index + 1}</TableCell>

                    <TableCell>
                      <Typography fontWeight="bold">
                        {student.studentName}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {student.className}
                      </Typography>
                    </TableCell>

                    {weekDays.map((day) => {
                      const dayEntries = student.entries.filter(
                        (entry) => entry.date.slice(0, 10) === day.date
                      );

                      return (
                        <TableCell
                          key={day.date}
                          sx={{ verticalAlign: 'top', whiteSpace: 'pre-wrap' }}
                        >
                          {dayEntries.length === 0 ? (
                            <Typography color="text.disabled">â€”</Typography>
                          ) : (
                            <Stack spacing={1}>
                              {dayEntries.map((entry) => (
                                <Box
                                  key={entry._id}
                                  sx={{
                                    p: 1,
                                    borderRadius: 1,
                                    bgcolor: 'action.hover',
                                    border: '1px solid',
                                    borderColor: 'divider',
                                  }}
                                >
                                  <Typography
                                    variant="body2"
                                    sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
                                  >
                                    {entry.content}
                                  </Typography>

                                  <Stack direction="row" spacing={0.5} sx={{ mt: 0.5 }}>
                                    <IconButton
                                      color="primary"
                                      size="small"
                                      title="Chá»‰nh sá»­a"
                                      onClick={() => handleOpenEdit(student, entry)}
                                    >
                                      <Edit fontSize="small" />
                                    </IconButton>
                                    <IconButton
                                      color="error"
                                      size="small"
                                      title="XÃ³a"
                                      onClick={() => handleDeleteNote(student._id, entry._id)}
                                    >
                                      <Delete fontSize="small" />
                                    </IconButton>
                                  </Stack>
                                </Box>
                              ))}
                            </Stack>
                          )}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      {/* EDIT ENTRY DIALOG */}
      <Dialog
        open={Boolean(editingNote)}
        onClose={() => setEditingNote(null)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Chá»‰nh sá»­a ghi nháº­n</DialogTitle>
        <DialogContent>
          {editingNote && (
            <Stack spacing={2} sx={{ mt: 1 }}>
              <Typography fontWeight="bold">
                {editingNote.studentName} â€” {editingNote.className}
              </Typography>

              <TextField
                label="NgÃ y ghi nháº­n"
                type="date"
                value={editDate}
                onChange={(event) => setEditDate(event.target.value)}
                fullWidth
                InputLabelProps={{ shrink: true }}
              />

              <TextField
                label="Ná»™i dung ghi chÃº"
                value={editText}
                onChange={(event) => setEditText(event.target.value)}
                multiline
                minRows={4}
                fullWidth
              />
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditingNote(null)}>Há»§y</Button>
          <Button
            variant="contained"
            onClick={handleUpdateNote}
            disabled={!editText.trim() || !editDate}
          >
            LÆ°u thay Ä‘á»•i
          </Button>
        </DialogActions>
      </Dialog>

      {/* TEMPLATE MANAGEMENT DIALOG */}
      <Dialog
        open={templateDialogOpen}
        onClose={() => setTemplateDialogOpen(false)}
        fullWidth
        maxWidth="md"
      >
        <DialogTitle>
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            Quáº£n lÃ½ ná»™i dung ghi chÃº máº«u
            <IconButton onClick={() => setTemplateDialogOpen(false)}>
              <Close />
            </IconButton>
          </Stack>
        </DialogTitle>

        <DialogContent>
          <Paper variant="outlined" sx={{ p: 2, mb: 3, bgcolor: '#fafafa' }}>
            <Typography fontWeight="bold" mb={2}>
              {templateEditId ? 'Chá»‰nh sá»­a ná»™i dung máº«u' : 'ThÃªm ná»™i dung máº«u'}
            </Typography>

            <TextField
              fullWidth
              multiline
              minRows={2}
              label="Ná»™i dung máº«u"
              placeholder="Nháº­p ná»™i dung ghi chÃº máº«u..."
              value={templateDraft}
              onChange={(event) => setTemplateDraft(event.target.value)}
            />

            <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
              <Button
                variant="contained"
                startIcon={templateEditId ? <Save /> : <Add />}
                onClick={handleSaveTemplate}
                disabled={templateSaving || !templateDraft.trim()}
              >
                {templateSaving
                  ? 'Äang lÆ°u...'
                  : templateEditId
                    ? 'Cáº­p nháº­t'
                    : 'ThÃªm ná»™i dung'}
              </Button>

              {templateEditId && (
                <Button
                  onClick={() => {
                    setTemplateEditId('');
                    setTemplateDraft('');
                  }}
                >
                  Há»§y sá»­a
                </Button>
              )}
            </Stack>
          </Paper>

          <Typography fontWeight="bold" mb={1}>
            Danh sÃ¡ch ná»™i dung máº«u
          </Typography>

          {templates.length === 0 ? (
            <Typography color="text.secondary">
              ChÆ°a cÃ³ ná»™i dung máº«u.
            </Typography>
          ) : (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Ná»™i dung</TableCell>
                    <TableCell align="center">Sá»­ dá»¥ng</TableCell>
                    <TableCell align="center">Thao tÃ¡c</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {templates.map((template) => (
                    <TableRow key={template._id}>
                      <TableCell sx={{ whiteSpace: 'pre-wrap' }}>
                        {template.content}
                      </TableCell>
                      <TableCell align="center">
                        <Switch
                          checked={template.active}
                          onChange={() => handleToggleTemplate(template)}
                        />
                      </TableCell>
                      <TableCell align="center">
                        <IconButton
                          color="primary"
                          onClick={() => handleEditTemplate(template)}
                        >
                          <Edit />
                        </IconButton>
                        <IconButton
                          color="error"
                          onClick={() => handleDeleteTemplate(template._id)}
                        >
                          <Delete />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </DialogContent>

        <DialogActions>
          <Button onClick={() => setTemplateDialogOpen(false)}>ÄÃ³ng</Button>
        </DialogActions>
      </Dialog>

      {/* NOTIFICATION */}
      <Snackbar
        open={snackbarOpen}
        autoHideDuration={3500}
        onClose={() => setSnackbarOpen(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          onClose={() => setSnackbarOpen(false)}
          severity={severity}
          variant="filled"
        >
          {message}
        </Alert>
      </Snackbar>
    </Box>
  );
}
