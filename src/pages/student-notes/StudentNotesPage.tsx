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
  ruleId?: string | null;
  ruleCode?: string;
  groupCode?: string;
  ruleTitle?: string;
  rulePoint?: number;
  violationCreated?: boolean;
  violationId?: string | null;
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
  ruleId?: string | null;
  ruleCode?: string;
  groupCode?: string;
  groupName?: string;
  ruleTitle?: string;
  rulePoint?: number;
}

interface RuleOption {
  _id: string;
  ruleCode: string;
  groupCode: string;
  groupName?: string;
  title: string;
  point?: number;
  active?: boolean;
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

// AcademicWeek dates may arrive as date-only strings or UTC ISO timestamps.
// Convert timestamps to the Vietnam calendar date to prevent the UTC+7 day shift.
const toVietnamDateString = (value: string) => {
  if (!value) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value).slice(0, 10);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(parsed);
  const get = (type: string) => parts.find((part) => part.type === type)?.value || '';
  return `${get('year')}-${get('month')}-${get('day')}`;
};

const addDaysToDateString = (dateString: string, days: number) => {
  const [year, month, day] = toVietnamDateString(dateString).split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
};

const formatDate = (dateString: string) => {
  if (!dateString) return '';
  const [year, month, day] = toVietnamDateString(dateString).split('-');
  return `${day}/${month}/${year}`;
};

// ==============================
// MAIN COMPONENT
// ==============================

export default function StudentNotesPage() {
  // Tuần học: dùng hook hiện có, không tự tính tuần hiện tại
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

  // Tìm và chọn học sinh
  const [name, setName] = useState('');
  const [className, setClassName] = useState('');
  const [classOptions, setClassOptions] = useState<ClassOption[]>([]);
  const [suggestions, setSuggestions] = useState<StudentSuggestion[]>([]);
  const [selectedStudents, setSelectedStudents] = useState<SelectedStudent[]>([]);

  // Nội dung ghi nhận
  const [note, setNote] = useState('');
  const [noteDate, setNoteDate] = useState(getLocalDateString());
  const [selectedTemplate, setSelectedTemplate] = useState('');

  // Dữ liệu theo tuần
  const [notes, setNotes] = useState<StudentNote[]>([]);
  const [templates, setTemplates] = useState<StudentNoteTemplate[]>([]);
  const [rules, setRules] = useState<RuleOption[]>([]);

  // Trạng thái tải/lưu
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [convertingRuleKey, setConvertingRuleKey] = useState('');

  // Tìm kiếm trong bảng
  const [recordSearch, setRecordSearch] = useState('');
  // Lọc học sinh có cùng mã nội quy từ 2 lần trở lên
  const [filterRepeatedRules, setFilterRepeatedRules] = useState(false);
  
  // Sửa một ghi chú con
  const [editingNote, setEditingNote] = useState<StudentNote | null>(null);
  const [editingEntryId, setEditingEntryId] = useState('');
  const [editText, setEditText] = useState('');
  const [editDate, setEditDate] = useState('');

  // Quản lý ghi chú mẫu
  const [templateDialogOpen, setTemplateDialogOpen] = useState(false);
  const [templateEditId, setTemplateEditId] = useState('');
  const [templateDraft, setTemplateDraft] = useState('');
  const [templateRuleId, setTemplateRuleId] = useState('');
  const [templateSaving, setTemplateSaving] = useState(false);

  // Thông báo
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
      console.error('Lỗi lấy ghi chú theo tuần:', error);
      setNotes([]);
      showMessage('Không thể tải danh sách ghi chú theo tuần', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchTemplates = async () => {
    try {
      const res = await api.get('/api/student-note-templates?all=true');
      setTemplates(Array.isArray(res.data) ? res.data : []);
    } catch (error) {
      console.error('Lỗi lấy ghi chú mẫu:', error);
      showMessage('Không thể tải danh mục ghi chú mẫu', 'error');
    }
  };

  const fetchRules = async () => {
    try {
      const res = await api.get('/api/rules');
      const payload = res.data;
      const list = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.rules)
          ? payload.rules
          : Array.isArray(payload?.data)
            ? payload.data
            : [];
      setRules(list.filter((rule: RuleOption) => rule.active !== false));
    } catch (error) {
      console.error('Lỗi lấy danh sách nội quy:', error);
      showMessage('Không thể tải danh sách nội quy để liên kết', 'error');
    }
  };

  const fetchClasses = async () => {
    try {
      const res = await api.get('/api/classes/with-teacher');
      setClassOptions(Array.isArray(res.data) ? res.data : []);
    } catch (error) {
      console.error('Lỗi lấy danh sách lớp:', error);
    }
  };

  useEffect(() => {
    fetchTemplates();
    fetchRules();
    fetchClasses();
  }, []);

  useEffect(() => {
    if (selectedWeekInfo) {
      fetchNotes();
    } else {
      setNotes([]);
    }
    // Chỉ tải lại khi tuần được chọn thay đổi hoặc danh sách tuần được tải xong.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedWeekInfo?._id]);

  // ==============================
  // WEEK DAYS: THỨ 2 ĐẾN THỨ 6
  // Giả định startDate của AcademicWeek là thứ Hai.
  // ==============================

  const weekDays = useMemo(() => {
    if (!selectedWeekInfo) return [];

    return Array.from({ length: 5 }, (_, index) => {
      const date = addDaysToDateString(selectedWeekInfo.startDate, index);
      return {
        date,
        label: `Thứ ${index + 2}`,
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
              .replace(/đ/g, 'd')
              .replace(/Đ/g, 'D')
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
        console.error('Lỗi tìm học sinh:', error);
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
      showMessage('Vui lòng chọn ít nhất một học sinh', 'error');
      return;
    }

    if (!note.trim()) {
      showMessage('Vui lòng nhập nội dung ghi chú', 'error');
      return;
    }

    if (!selectedWeekInfo) {
      showMessage('Vui lòng chọn tuần học', 'error');
      return;
    }

    const weekStart = toVietnamDateString(selectedWeekInfo.startDate);
    const weekEnd = toVietnamDateString(selectedWeekInfo.endDate);

    if (noteDate < weekStart || noteDate > weekEnd) {
      showMessage('Ngày ghi nhận không thuộc tuần đang chọn', 'error');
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
        ...(selectedTemplate
          ? { templateId: selectedTemplate }
          : {}),
      });

      showMessage('Đã lưu ghi nhận thành công');
      setSelectedStudents([]);
      setName('');
      setNote('');
      setSelectedTemplate('');
      setSuggestions([]);

      await fetchNotes();
    } catch (error: any) {
      console.error('Lỗi lưu ghi chú:', error);
      showMessage(
        error.response?.data?.message || 'Không thể lưu ghi chú',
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
      showMessage('Nội dung ghi chú không được để trống', 'error');
      return;
    }

    if (!selectedWeekInfo) {
      showMessage('Không tìm thấy thông tin tuần học', 'error');
      return;
    }

    const weekStart = toVietnamDateString(selectedWeekInfo.startDate);
    const weekEnd = toVietnamDateString(selectedWeekInfo.endDate);

    if (editDate < weekStart || editDate > weekEnd) {
      showMessage('Ngày ghi nhận không thuộc tuần đang chọn', 'error');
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

      showMessage('Đã cập nhật ghi chú');
      setEditingNote(null);
      setEditingEntryId('');
      await fetchNotes();
    } catch (error: any) {
      console.error('Lỗi cập nhật ghi chú:', error);
      showMessage(
        error.response?.data?.message || 'Không thể cập nhật ghi chú',
        'error'
      );
    }
  };

  const handleDeleteNote = async (weeklyId: string, entryId: string) => {
    const confirmed = window.confirm(
      'Bạn có chắc chắn muốn xóa nội dung ghi nhận này?'
    );
    if (!confirmed) return;

    try {
      await api.delete(
        `/api/student-notes-weekly/${weeklyId}/entries/${entryId}`
      );
      showMessage('Đã xóa ghi nhận');
      await fetchNotes();
    } catch (error) {
      console.error('Lỗi xóa ghi chú:', error);
      showMessage('Không thể xóa ghi chú', 'error');
    }
  };

  // ==============================
  // TEMPLATE MANAGEMENT
  // ==============================

  const handleOpenTemplateDialog = () => {
    setTemplateEditId('');
    setTemplateDraft('');
    setTemplateRuleId('');
    setTemplateDialogOpen(true);
  };

  const handleEditTemplate = (template: StudentNoteTemplate) => {
    setTemplateEditId(template._id);
    setTemplateDraft(template.content);
    setTemplateRuleId(template.ruleId || '');
    setTemplateDialogOpen(true);
  };

  const handleSaveTemplate = async () => {
    if (!templateDraft.trim()) {
      showMessage('Vui lòng nhập nội dung mẫu', 'error');
      return;
    }

    try {
      setTemplateSaving(true);

      if (templateEditId) {
        await api.put(`/api/student-note-templates/${templateEditId}`, {
          content: templateDraft.trim(),
          ruleId: templateRuleId || null,
        });
        showMessage('Đã cập nhật nội dung mẫu');
      } else {
        await api.post('/api/student-note-templates', {
          content: templateDraft.trim(),
          ruleId: templateRuleId || null,
        });
        showMessage('Đã thêm nội dung mẫu');
      }

      setTemplateDialogOpen(false);
      setTemplateDraft('');
      setTemplateEditId('');
      setTemplateRuleId('');
      await fetchTemplates();
    } catch (error: any) {
      console.error('Lỗi lưu mẫu:', error);
      showMessage(
        error.response?.data?.message || 'Không thể lưu mẫu',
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
        template.active ? 'Đã tắt nội dung mẫu' : 'Đã bật nội dung mẫu'
      );
      await fetchTemplates();
    } catch (error) {
      console.error('Lỗi thay đổi trạng thái:', error);
      showMessage('Không thể thay đổi trạng thái mẫu', 'error');
    }
  };

  const handleDeleteTemplate = async (id: string) => {
    const confirmed = window.confirm('Bạn có chắc chắn muốn xóa ghi chú mẫu này?');
    if (!confirmed) return;

    try {
      await api.delete(`/api/student-note-templates/${id}`);
      showMessage('Đã xóa nội dung mẫu');
      await fetchTemplates();
    } catch (error) {
      console.error('Lỗi xóa mẫu:', error);
      showMessage('Không thể xóa ghi chú mẫu', 'error');
    }
  };

  const getRuleGroups = (student: StudentNote) => {
    const groups = new Map<string, { ruleId: string; ruleCode: string; ruleTitle: string; total: number; pending: number; converted: number }>();
    student.entries.forEach((entry) => {
      if (!entry.ruleId) return;
      const key = String(entry.ruleId);
      const current = groups.get(key) || {
        ruleId: key,
        ruleCode: entry.ruleCode || '',
        ruleTitle: entry.ruleTitle || '',
        total: 0,
        pending: 0,
        converted: 0,
      };
      current.total += 1;
      if (entry.violationCreated) current.converted += 1;
      else current.pending += 1;
      groups.set(key, current);
    });
    return Array.from(groups.values());
  };

  const handleConvertRule = async (student: StudentNote, ruleId: string) => {
    const group = getRuleGroups(student).find((item) => item.ruleId === ruleId);
    if (!group || group.pending < 3) return;
    const confirmed = window.confirm(
      `Chuyển 3 ghi chú chưa chuyển của ${student.studentName} (${student.className}) theo nội quy ${group.ruleCode} thành một vi phạm?`
    );
    if (!confirmed) return;

    const key = `${student._id}_${ruleId}`;
    try {
      setConvertingRuleKey(key);
      const response = await api.post(`/api/student-notes-weekly/${student._id}/convert-rule`, { ruleId });
      showMessage(response.data?.message || 'Đã chuyển ghi chú thành vi phạm');
      await fetchNotes();
    } catch (error: any) {
      console.error('Lỗi chuyển ghi chú thành vi phạm:', error);
      showMessage(error.response?.data?.message || 'Không thể chuyển ghi chú thành vi phạm', 'error');
      await fetchNotes();
    } finally {
      setConvertingRuleKey('');
    }
  };
  const hasRepeatedRule = (student: StudentNote) => {
  const ruleCounts = new Map<string, number>();

  student.entries.forEach((entry) => {
    const ruleCode = String(entry.ruleCode || '')
      .trim()
      .toUpperCase();

    if (!ruleCode) return;

    ruleCounts.set(
      ruleCode,
      (ruleCounts.get(ruleCode) || 0) + 1
    );
  });

  return Array.from(ruleCounts.values()).some(
    (count) => count >= 2
  );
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
    .filter((student) => {
      if (!filterRepeatedRules) return true;

      const counts = new Map<string, number>();

      student.entries.forEach((entry) => {
        const code = String(entry.ruleCode || '')
          .trim()
          .toUpperCase();

        if (code) {
          counts.set(code, (counts.get(code) || 0) + 1);
        }
      });

      return Array.from(counts.values()).some(
        (count) => count >= 2
      );
    })
    .sort((a, b) => {
      const classCompare = a.className.localeCompare(b.className, 'vi');
      return classCompare || a.studentName.localeCompare(b.studentName, 'vi');
    });
}, [notes, recordSearch, filterRepeatedRules]);

  const totalEntries = filteredNotes.reduce(
    (total, student) => total + student.entries.length,
    0
  );

  const handleExportExcel = () => {
    if (filteredNotes.length === 0) {
      showMessage('Không có dữ liệu để xuất Excel', 'error');
      return;
    }

    const rows: Record<string, string | number>[] = [];

    filteredNotes.forEach((student, index) => {
      const row: Record<string, string | number> = {
        STT: index + 1,
        'Họ tên học sinh': student.studentName,
        'Lớp': student.className,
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
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Ghi chú tuần');

    XLSX.writeFile(
      workbook,
      `Ghi_chu_tuan_${selectedWeekInfo?.weekNumber ?? 'NA'}.xlsx`
    );

    showMessage('Đã xuất file Excel');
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
            Ghi nhận học sinh
          </Typography>
          <Typography color="text.secondary" variant="body2">
            Theo dõi ghi nhận theo từng tuần học; dữ liệu các tuần được lưu riêng.
          </Typography>
        </Box>

        <Button
          variant="outlined"
          startIcon={<Settings />}
          onClick={handleOpenTemplateDialog}
        >
          Quản lý ghi chú mẫu
        </Button>
      </Stack>

      {/* CREATE NOTE */}
      <Paper sx={{ p: { xs: 2, sm: 3 }, mb: 3 }} elevation={2}>
        <Typography variant="h6" fontWeight="bold" gutterBottom>
          1. Tạo ghi nhận mới
        </Typography>
        <Divider sx={{ mb: 2 }} />

        <Stack spacing={2}>
          <TextField
            select
            label="Lọc theo lớp"
            value={className}
            onChange={(event) => setClassName(event.target.value)}
            fullWidth
          >
            <MenuItem value="">Tất cả các lớp</MenuItem>
            {classOptions.map((cls) => (
              <MenuItem key={cls._id} value={cls.className}>
                {cls.className}{cls.teacher ? ` — ${cls.teacher}` : ''}
              </MenuItem>
            ))}
          </TextField>
          <FormControlLabel
            control={
              <Switch
                checked={filterRepeatedRules}
                onChange={(event) =>
                  setFilterRepeatedRules(event.target.checked)
                }
                color="primary"
              />
            }
            label="Chỉ hiển thị học sinh có cùng mã nội quy từ 2 lần trở lên"
          />
          <TextField
            label="Tìm học sinh theo tên"
            placeholder="Nhập tên học sinh..."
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
                    Lớp: {student.className}
                  </Typography>
                </Box>
              ))}
            </Paper>
          )}

          <Box>
            <Typography fontWeight="bold" mb={1}>
              Học sinh đã chọn ({selectedStudents.length})
            </Typography>

            {selectedStudents.length === 0 ? (
              <Typography color="text.secondary" variant="body2">
                Chưa chọn học sinh.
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
                Xóa tất cả học sinh đã chọn
              </Button>
            )}
          </Box>

          <Divider />

          <TextField
            select
            label="Chọn nội dung ghi chú mẫu (không bắt buộc)"
            value={selectedTemplate}
            onChange={(event) => handleTemplateChange(event.target.value)}
            fullWidth
          >
            <MenuItem value="">-- Nhập nội dung thủ công --</MenuItem>
            {templates.filter((item) => item.active).map((template) => (
              <MenuItem key={template._id} value={template._id}>
                {template.content}
              </MenuItem>
            ))}
          </TextField>


          <TextField
            label="Ngày ghi nhận"
            type="date"
            value={noteDate}
            onChange={(event) => setNoteDate(event.target.value)}
            fullWidth
            InputLabelProps={{ shrink: true }}
            helperText={
              selectedWeekInfo
                ? `Tuần ${selectedWeekInfo.weekNumber}: ${formatDate(selectedWeekInfo.startDate)} – ${formatDate(selectedWeekInfo.endDate)}`
                : 'Chọn tuần học trước khi ghi nhận'
            }
          />

          <TextField
            label="Nội dung ghi chú"
            placeholder="Nhập nội dung cần ghi nhận..."
            value={note}
            onChange={(event) => {
              setNote(event.target.value);
            }}
            fullWidth
            multiline
            minRows={4}
            maxRows={10}
          />

          <Typography variant="caption" color="text.secondary">
            Có thể sửa nội dung sau khi chọn mẫu. Việc chỉnh sửa không làm thay đổi mẫu đã lưu.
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
            {saving ? 'Đang lưu...' : 'Lưu ghi nhận'}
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
              2. Bảng ghi nhận theo tuần
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {filteredNotes.length} học sinh · {totalEntries} nội dung ghi nhận
              {currentWeek ? ` · Tuần hiện tại: ${currentWeek}` : ''}
            </Typography>
          </Box>

          <Button
            variant="contained"
            color="success"
            startIcon={<FileDownload />}
            onClick={handleExportExcel}
            disabled={filteredNotes.length === 0}
          >
            Xuất Excel
          </Button>
        </Stack>

        <TextField
          select
          label="Chọn tuần học"
          value={selectedWeek === '' ? '' : String(selectedWeek)}
          onChange={(event) => setSelectedWeek(
            event.target.value === '' ? '' : Number(event.target.value)
          )}
          fullWidth
          sx={{ mb: 2 }}
        >
          <MenuItem value="">-- Chọn tuần học --</MenuItem>
          {academicWeeks.map((week) => (
            <MenuItem
              key={week._id}
              value={String(week.weekNumber)}
            >
              Tuần {week.weekNumber} ({formatDate(week.startDate)} – {formatDate(week.endDate)})
              {' · '}
              {week.academicYear}
            </MenuItem>
          ))}
        </TextField>

        <TextField
          fullWidth
          size="small"
          placeholder="Tìm theo tên học sinh, lớp hoặc nội dung..."
          value={recordSearch}
          onChange={(event) => setRecordSearch(event.target.value)}
          sx={{ mb: 2 }}
        />

        {!selectedWeekInfo ? (
          <Typography color="text.secondary" textAlign="center" sx={{ py: 4 }}>
            Vui lòng chọn tuần học để xem bảng ghi nhận.
          </Typography>
        ) : loading ? (
          <Box sx={{ textAlign: 'center', py: 4 }}>
            <CircularProgress />
          </Box>
        ) : filteredNotes.length === 0 ? (
          <Typography color="text.secondary" textAlign="center" sx={{ py: 4 }}>
            Tuần này chưa có dữ liệu ghi nhận.
          </Typography>
        ) : (
          <TableContainer sx={{ overflowX: 'auto' }}>
            <Table size="small" sx={{ minWidth: 1320 }}>
              <TableHead>
                <TableRow sx={{ bgcolor: '#eeeeee' }}>
                  <TableCell width={55}>STT</TableCell>
                  <TableCell sx={{ minWidth: 190 }}>Học sinh / Lớp</TableCell>
                  <TableCell sx={{ minWidth: 250 }}>Theo dõi nội quy / Chuyển vi phạm</TableCell>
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

                    <TableCell sx={{ verticalAlign: 'top' }}>
                      {getRuleGroups(student).length === 0 ? (
                        <Typography variant="body2" color="text.disabled">Chưa liên kết nội quy</Typography>
                      ) : (
                        <Stack spacing={1}>
                          {getRuleGroups(student).map((group) => {
                            const key = `${student._id}_${group.ruleId}`;
                            return (
                              <Box key={group.ruleId} sx={{ p: 1, border: '1px solid', borderColor: 'divider', borderRadius: 1 }}>
                                <Typography variant="body2" fontWeight="bold">
                                  Mã nội quy: {group.ruleCode}
                                </Typography>
                                <Typography variant="caption" color="text.secondary">
                                  Chưa chuyển: {group.pending} · Đã chuyển: {group.converted}
                                </Typography>
                                {group.pending >= 3 ? (
                                  <Button
                                    size="small"
                                    variant="contained"
                                    color="warning"
                                    sx={{ mt: 0.75 }}
                                    disabled={convertingRuleKey === key}
                                    onClick={() => handleConvertRule(student, group.ruleId)}
                                  >
                                    {convertingRuleKey === key ? 'Đang chuyển...' : `Chuyển 3 ghi chú (${group.pending})`}
                                  </Button>
                                ) : (
                                  <Typography variant="caption" display="block" color="text.secondary">
                                    Cần thêm {3 - group.pending} ghi chú để chuyển
                                  </Typography>
                                )}
                              </Box>
                            );
                          })}
                        </Stack>
                      )}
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
                            <Typography color="text.disabled">—</Typography>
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

                                  {entry.ruleId && (
                                    <Stack direction="row" spacing={0.5} alignItems="center" sx={{ mt: 0.5, flexWrap: 'wrap' }}>
                                      <Chip size="small" color="info" variant="outlined" label={`Mã nội quy: ${entry.ruleCode}`} />
                                      {entry.violationCreated && <Chip size="small" color="success" label="Đã chuyển vi phạm" />}
                                    </Stack>
                                  )}

                                  <Stack direction="row" spacing={0.5} sx={{ mt: 0.5 }}>
                                    <IconButton
                                      color="primary"
                                      size="small"
                                      title={entry.violationCreated ? 'Ghi chú đã chuyển thành vi phạm' : 'Chỉnh sửa'}
                                      disabled={Boolean(entry.violationCreated)}
                                      onClick={() => handleOpenEdit(student, entry)}
                                    >
                                      <Edit fontSize="small" />
                                    </IconButton>
                                    <IconButton
                                      color="error"
                                      size="small"
                                      title={entry.violationCreated ? 'Ghi chú đã chuyển thành vi phạm' : 'Xóa'}
                                      disabled={Boolean(entry.violationCreated)}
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
        <DialogTitle>Chỉnh sửa ghi nhận</DialogTitle>
        <DialogContent>
          {editingNote && (
            <Stack spacing={2} sx={{ mt: 1 }}>
              <Typography fontWeight="bold">
                {editingNote.studentName} — {editingNote.className}
              </Typography>

              <TextField
                label="Ngày ghi nhận"
                type="date"
                value={editDate}
                onChange={(event) => setEditDate(event.target.value)}
                fullWidth
                InputLabelProps={{ shrink: true }}
              />

              <TextField
                label="Nội dung ghi chú"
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
          <Button onClick={() => setEditingNote(null)}>Hủy</Button>
          <Button
            variant="contained"
            onClick={handleUpdateNote}
            disabled={!editText.trim() || !editDate}
          >
            Lưu thay đổi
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
            Quản lý nội dung ghi chú mẫu
            <IconButton onClick={() => setTemplateDialogOpen(false)}>
              <Close />
            </IconButton>
          </Stack>
        </DialogTitle>

        <DialogContent>
          <Paper variant="outlined" sx={{ p: 2, mb: 3, bgcolor: '#fafafa' }}>
            <Typography fontWeight="bold" mb={2}>
              {templateEditId ? 'Chỉnh sửa nội dung mẫu' : 'Thêm nội dung mẫu'}
            </Typography>

            <TextField
              fullWidth
              multiline
              minRows={2}
              label="Nội dung mẫu"
              placeholder="Nhập nội dung ghi chú mẫu..."
              value={templateDraft}
              onChange={(event) => setTemplateDraft(event.target.value)}
            />

            <TextField
              select
              fullWidth
              sx={{ mt: 2 }}
              label="Liên kết nội quy (không bắt buộc)"
              value={templateRuleId}
              onChange={(event) => setTemplateRuleId(event.target.value)}
              helperText="Khi chọn mẫu này để ghi chú, nội quy sẽ được tự động gắn. Để trống nếu mẫu chỉ dùng ghi chú thông thường."
            >
              <MenuItem value="">-- Không liên kết nội quy --</MenuItem>
              {rules.map((rule) => (
                <MenuItem key={rule._id} value={rule._id}>
                  {rule.groupCode} · {rule.ruleCode} — {rule.title}
                  {typeof rule.point === 'number' ? ` (${rule.point} điểm)` : ''}
                </MenuItem>
              ))}
            </TextField>

            <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
              <Button
                variant="contained"
                startIcon={templateEditId ? <Save /> : <Add />}
                onClick={handleSaveTemplate}
                disabled={templateSaving || !templateDraft.trim()}
              >
                {templateSaving
                  ? 'Đang lưu...'
                  : templateEditId
                    ? 'Cập nhật'
                    : 'Thêm nội dung'}
              </Button>

              {templateEditId && (
                <Button
                  onClick={() => {
                    setTemplateEditId('');
                    setTemplateDraft('');
                  }}
                >
                  Hủy sửa
                </Button>
              )}
            </Stack>
          </Paper>

          <Typography fontWeight="bold" mb={1}>
            Danh sách nội dung mẫu
          </Typography>

          {templates.length === 0 ? (
            <Typography color="text.secondary">
              Chưa có nội dung mẫu.
            </Typography>
          ) : (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Nội dung</TableCell>
                    <TableCell>Nội quy liên kết</TableCell>
                    <TableCell align="center">Sử dụng</TableCell>
                    <TableCell align="center">Thao tác</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {templates.map((template) => (
                    <TableRow key={template._id}>
                      <TableCell sx={{ whiteSpace: 'pre-wrap' }}>
                        {template.content}
                      </TableCell>
                      <TableCell>
                        {template.ruleId
                          ? `${template.groupCode || ''} · ${template.ruleCode || ''} — ${template.ruleTitle || rules.find((rule) => rule._id === template.ruleId)?.title || 'Đã liên kết nội quy'}`
                          : <Typography variant="body2" color="text.secondary">Không liên kết</Typography>}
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
          <Button onClick={() => setTemplateDialogOpen(false)}>Đóng</Button>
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
