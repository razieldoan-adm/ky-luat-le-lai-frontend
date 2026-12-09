
import { useEffect, useState } from 'react';
import {
  Box,
  Typography,
  TextField,
  Button,
  Snackbar,
  Alert,
  Paper,
  Stack,
  Switch,
  FormControlLabel,
  Divider,
} from '@mui/material';
import api from '../../api/api';

interface Settings {
  maxConductScore: number;
  minAcademicCountToRank: number;
  maxClassAcademicScoresByGrade: { [grade: string]: number };
  disciplinePointDeduction: {
    lineup: number;
    hygiene: number;
  };
  maxWeeklyDisciplineScore: number;
  maxWeeklyAttendanceScore: number;
  maxWeeklyHygieneScore: number;
  backgroundImagePC: string;
  backgroundImageMobile: string;
  showLunarCalendar: boolean;
  showCountdown: boolean;
  showClock: boolean;
}

const defaultSettings: Settings = {
  maxConductScore: 100,
  minAcademicCountToRank: 5,
  maxClassAcademicScoresByGrade: {
    '6': 10,
    '7': 10,
    '8': 10,
    '9': 10,
  },
  disciplinePointDeduction: {
    lineup: 10,
    hygiene: 10,
  },
  maxWeeklyDisciplineScore: 100,
  maxWeeklyAttendanceScore: 100,
  maxWeeklyHygieneScore: 100,
  backgroundImagePC: '',
  backgroundImageMobile: '',
  showLunarCalendar: true,
  showCountdown: true,
  showClock: true,
};

export default function AdminSettingPage() {
  const [settings, setSettings] =
    useState<Settings>(defaultSettings);

  const [snackbar, setSnackbar] = useState({
    open: false,
    message: '',
    severity: 'success' as 'success' | 'error',
  });

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const res = await api.get('/api/settings');
      const data = res.data || {};

      setSettings({
        ...defaultSettings,
        ...data,
        maxClassAcademicScoresByGrade: {
          ...defaultSettings.maxClassAcademicScoresByGrade,
          ...(data.maxClassAcademicScoresByGrade || {}),
        },
        disciplinePointDeduction: {
          ...defaultSettings.disciplinePointDeduction,
          ...(data.disciplinePointDeduction || {}),
        },
      });
    } catch (err) {
      console.error('Lỗi khi lấy settings:', err);
    }
  };

  const handleChange = (field: keyof Settings, value: any) => {
    setSettings(prev => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleLimitChange = (grade: string, value: number) => {
    setSettings(prev => ({
      ...prev,
      maxClassAcademicScoresByGrade: {
        ...prev.maxClassAcademicScoresByGrade,
        [grade]: value,
      },
    }));
  };

  const handleDisciplineChange = (
    type: 'lineup' | 'hygiene',
    value: number
  ) => {
    setSettings(prev => ({
      ...prev,
      disciplinePointDeduction: {
        ...prev.disciplinePointDeduction,
        [type]: value,
      },
    }));
  };

  const handleSave = async () => {
    try {
      await api.put('/api/settings', settings);

      setSnackbar({
        open: true,
        message: 'Đã lưu cấu hình hệ thống.',
        severity: 'success',
      });
    } catch (err) {
      console.error('Lỗi khi lưu settings:', err);

      setSnackbar({
        open: true,
        message: 'Lỗi khi lưu cấu hình.',
        severity: 'error',
      });
    }
  };

  return (
    <Box sx={{ p: { xs: 1.5, md: 3 } }}>
      <Typography variant="h5" fontWeight="bold" gutterBottom>
        ⚙️ Cấu hình hệ thống
      </Typography>

      {/* HÌNH NỀN */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Typography variant="h6" fontWeight="bold" gutterBottom>
          🖼️ Hình nền Dashboard
        </Typography>

        <TextField
          fullWidth
          label="URL hình nền máy tính (PC)"
          value={settings.backgroundImagePC}
          onChange={e =>
            handleChange('backgroundImagePC', e.target.value)
          }
          placeholder="https://..."
          sx={{ mb: 2 }}
        />

        {settings.backgroundImagePC && (
          <Box
            sx={{
              mb: 3,
              borderRadius: 2,
              overflow: 'hidden',
              border: '1px solid #ddd',
            }}
          >
            <Typography variant="caption" sx={{ p: 1, display: 'block' }}>
              Xem trước hình nền PC
            </Typography>
            <Box
              component="img"
              src={settings.backgroundImagePC}
              alt="Hình nền PC"
              sx={{
                width: '100%',
                height: 180,
                objectFit: 'cover',
              }}
            />
          </Box>
        )}

        <TextField
          fullWidth
          label="URL hình nền điện thoại (Mobile)"
          value={settings.backgroundImageMobile}
          onChange={e =>
            handleChange('backgroundImageMobile', e.target.value)
          }
          placeholder="https://..."
          sx={{ mb: 2 }}
        />

        {settings.backgroundImageMobile && (
          <Box
            sx={{
              width: 220,
              mx: 'auto',
              borderRadius: 2,
              overflow: 'hidden',
              border: '1px solid #ddd',
            }}
          >
            <Typography variant="caption" sx={{ p: 1, display: 'block' }}>
              Xem trước hình nền Mobile
            </Typography>
            <Box
              component="img"
              src={settings.backgroundImageMobile}
              alt="Hình nền Mobile"
              sx={{
                width: '100%',
                height: 300,
                objectFit: 'cover',
              }}
            />
          </Box>
        )}

        <Typography variant="caption" color="text.secondary">
          Lưu ý: hiện tại sử dụng đường dẫn ảnh trực tuyến.
        </Typography>
      </Paper>

      {/* DASHBOARD */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Typography variant="h6" fontWeight="bold" gutterBottom>
          📅 Cấu hình lịch và thời gian Dashboard
        </Typography>

        <Stack spacing={1}>
          <FormControlLabel
            control={
              <Switch
                checked={settings.showLunarCalendar}
                onChange={e =>
                  handleChange('showLunarCalendar', e.target.checked)
                }
              />
            }
            label="Hiển thị lịch âm dương"
          />

          <FormControlLabel
            control={
              <Switch
                checked={settings.showCountdown}
                onChange={e =>
                  handleChange('showCountdown', e.target.checked)
                }
              />
            }
            label="Hiển thị đếm ngược Tết"
          />

          <FormControlLabel
            control={
              <Switch
                checked={settings.showClock}
                onChange={e =>
                  handleChange('showClock', e.target.checked)
                }
              />
            }
            label="Hiển thị đồng hồ thời gian thực"
          />
        </Stack>
      </Paper>

      {/* ĐIỂM HẠNH KIỂM */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Typography variant="h6" gutterBottom>
          Điểm hạnh kiểm tối đa
        </Typography>
        <TextField
          type="number"
          value={settings.maxConductScore}
          onChange={e =>
            handleChange('maxConductScore', Number(e.target.value))
          }
          sx={{ mb: 2 }}
        />

        <Typography variant="h6" gutterBottom>
          Số đầu bài tối thiểu để xếp hạng thi đua
        </Typography>
        <TextField
          type="number"
          value={settings.minAcademicCountToRank}
          onChange={e =>
            handleChange('minAcademicCountToRank', Number(e.target.value))
          }
          sx={{ mb: 2 }}
        />

        <Typography variant="h6" gutterBottom>
          Giới hạn điểm số đầu bài theo khối
        </Typography>
        <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
          {Object.entries(settings.maxClassAcademicScoresByGrade).map(
            ([grade, limit]) => (
              <TextField
                key={grade}
                label={`Khối ${grade}`}
                type="number"
                value={limit}
                onChange={e =>
                  handleLimitChange(grade, Number(e.target.value))
                }
                sx={{ width: 100 }}
              />
            )
          )}
        </Stack>
      </Paper>

      {/* ĐIỂM TRỪ */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Typography variant="h6" gutterBottom>
          Giới hạn điểm trừ xếp hàng và vệ sinh
        </Typography>

        <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
          <TextField
            label="Xếp hàng"
            type="number"
            value={settings.disciplinePointDeduction.lineup}
            onChange={e =>
              handleDisciplineChange('lineup', Number(e.target.value))
            }
            sx={{ width: 150 }}
          />

          <TextField
            label="Vệ sinh"
            type="number"
            value={settings.disciplinePointDeduction.hygiene}
            onChange={e =>
              handleDisciplineChange('hygiene', Number(e.target.value))
            }
            sx={{ width: 150 }}
          />
        </Stack>

        <Divider sx={{ my: 2 }} />

        {([
          ['maxWeeklyDisciplineScore', 'Điểm tối đa tuần (kỷ luật)'],
          ['maxWeeklyAttendanceScore', 'Điểm tối đa tuần (chuyên cần)'],
          ['maxWeeklyHygieneScore', 'Điểm tối đa tuần (vệ sinh)'],
        ] as const).map(([field, label]) => (
          <Box key={field} sx={{ mb: 2 }}>
            <Typography variant="subtitle1" gutterBottom>
              {label}
            </Typography>
            <TextField
              type="number"
              value={settings[field]}
              onChange={e =>
                handleChange(field, Number(e.target.value))
              }
            />
          </Box>
        ))}
      </Paper>

      <Button
        variant="contained"
        color="primary"
        onClick={handleSave}
        size="large"
      >
        💾 Lưu cấu hình
      </Button>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={3000}
        onClose={() =>
          setSnackbar(prev => ({ ...prev, open: false }))
        }
        anchorOrigin={{
          vertical: 'bottom',
          horizontal: 'center',
        }}
      >
        <Alert severity={snackbar.severity}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}
