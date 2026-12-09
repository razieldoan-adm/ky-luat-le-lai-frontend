
import { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Typography,
  IconButton,
  Paper,
  Stack,
  CircularProgress,
} from '@mui/material';
import {
  ChevronLeft,
  ChevronRight,
  AccessTime,
} from '@mui/icons-material';

import { Solar } from 'lunar-javascript';
import api from '../api/api';

import tetMobile from '../assets/tet-mobile.jpg';
import tetPC from '../assets/tet-pc.jpg';

interface Settings {
  backgroundImagePC: string;
  backgroundImageMobile: string;
  showLunarCalendar: boolean;
  showCountdown: boolean;
  showClock: boolean;
}

interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

const WEEK_DAYS = [
  'Thứ 2',
  'Thứ 3',
  'Thứ 4',
  'Thứ 5',
  'Thứ 6',
  'Thứ 7',
  'CN',
];

const TET_DATE = new Date(2027, 1, 6, 0, 0, 0);

const defaultSettings: Settings = {
  backgroundImagePC: '',
  backgroundImageMobile: '',
  showLunarCalendar: true,
  showCountdown: true,
  showClock: true,
};

const getLunarDate = (date: Date) => {
  const solar = Solar.fromYmd(
    date.getFullYear(),
    date.getMonth() + 1,
    date.getDate()
  );

  const lunar = solar.getLunar();

  return {
    day: lunar.getDay(),
    month: lunar.getMonth(),
    dayText: lunar.getDayInChinese(),
    monthText: lunar.getMonthInChinese(),
    yearText: lunar.getYearInGanZhi(),
  };
};

const getTimeLeft = (target: Date): TimeLeft => {
  const distance = Math.max(
    0,
    target.getTime() - new Date().getTime()
  );

  return {
    days: Math.floor(distance / 86400000),
    hours: Math.floor((distance / 3600000) % 24),
    minutes: Math.floor((distance / 60000) % 60),
    seconds: Math.floor((distance / 1000) % 60),
  };
};

const DashboardPage = () => {
  const [settings, setSettings] =
    useState<Settings>(defaultSettings);

  const [loading, setLoading] = useState(true);
  const [isMobile, setIsMobile] = useState(false);

  const [now, setNow] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());

  const [viewDate, setViewDate] = useState(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  );

  const [showCountdown, setShowCountdown] = useState(true);

  // Lấy cấu hình từ MongoDB
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const res = await api.get('/api/settings');

        const data = {
          ...defaultSettings,
          ...res.data,
        };

        setSettings(data);
        setShowCountdown(data.showCountdown);
      } catch (error) {
        console.error('Không lấy được cấu hình Dashboard:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchSettings();
  }, []);

  // Đồng hồ và đếm ngược
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // Kiểm tra thiết bị
  useEffect(() => {
    const checkScreen = () => {
      setIsMobile(window.innerWidth <= 768);
    };

    checkScreen();

    window.addEventListener('resize', checkScreen);

    return () => {
      window.removeEventListener('resize', checkScreen);
    };
  }, []);

  // Đồng bộ ngày hiện tại khi sang ngày mới
  useEffect(() => {
    const today = new Date();

    setSelectedDate(today);
    setViewDate(
      new Date(today.getFullYear(), today.getMonth(), 1)
    );
  }, [now.getDate()]);

  const backgroundImage = isMobile
    ? settings.backgroundImageMobile || tetMobile
    : settings.backgroundImagePC || tetPC;

  const timeLeft = useMemo(
    () => getTimeLeft(TET_DATE),
    [now]
  );

  const todayLunar = getLunarDate(now);
  const selectedLunar = getLunarDate(selectedDate);

  // Tính ngày trong tháng
  const calendarDays = useMemo(() => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();

    const firstDay = new Date(year, month, 1);
    const totalDays = new Date(year, month + 1, 0).getDate();

    // Chuyển Chủ nhật từ 0 thành 6
    const startOffset = (firstDay.getDay() + 6) % 7;

    const result: (Date | null)[] = [];

    for (let i = 0; i < startOffset; i++) {
      result.push(null);
    }

    for (let day = 1; day <= totalDays; day++) {
      result.push(new Date(year, month, day));
    }

    return result;
  }, [viewDate]);

  const changeMonth = (amount: number) => {
    setViewDate(
      new Date(
        viewDate.getFullYear(),
        viewDate.getMonth() + amount,
        1
      )
    );
  };

  const formatNumber = (value: number) =>
    String(value).padStart(2, '0');

  const isSameDate = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  const monthName = `Tháng ${viewDate.getMonth() + 1}/${viewDate.getFullYear()}`;

  if (loading) {
    return (
      <Box
        sx={{
          minHeight: '60vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box
      sx={{
        minHeight: '100vh',
        p: { xs: 1.5, md: 3 },
        backgroundImage: `url("${backgroundImage}")`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundAttachment: 'fixed',
        position: 'relative',
        overflow: 'auto',
        '&::before': {
          content: '""',
          position: 'fixed',
          inset: 0,
          background: 'rgba(0,0,0,0.35)',
          pointerEvents: 'none',
          zIndex: 0,
        },
      }}
    >
      <Box
        sx={{
          position: 'relative',
          zIndex: 1,
          maxWidth: 1050,
          mx: 'auto',
        }}
      >
        {/* HEADER */}
        <Paper
          sx={{
            p: 2,
            mb: 2,
            borderRadius: 3,
            background: 'rgba(255,255,255,0.90)',
            backdropFilter: 'blur(10px)',
          }}
        >
          <Typography
            variant="h5"
            fontWeight="bold"
            textAlign="center"
          >
            📅 LỊCH VÀ THỜI GIAN
          </Typography>

          {settings.showClock && (
            <Stack
              direction="row"
              justifyContent="center"
              alignItems="center"
              spacing={1}
              mt={1}
            >
              <AccessTime color="primary" />

              <Typography
                variant="h4"
                fontWeight="bold"
                color="primary.main"
              >
                {formatNumber(now.getHours())}:
                {formatNumber(now.getMinutes())}:
                {formatNumber(now.getSeconds())}
              </Typography>
            </Stack>
          )}

          {settings.showLunarCalendar && (
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              justifyContent="center"
              spacing={{ xs: 1, sm: 5 }}
              mt={2}
              textAlign="center"
            >
              <Box>
                <Typography color="text.secondary">
                  DƯƠNG LỊCH
                </Typography>

                <Typography variant="h5" fontWeight="bold">
                  {formatNumber(now.getDate())}/
                  {formatNumber(now.getMonth() + 1)}/
                  {now.getFullYear()}
                </Typography>

                <Typography color="text.secondary">
                  {WEEK_DAYS[(now.getDay() + 6) % 7]}
                </Typography>
              </Box>

              <Box>
                <Typography color="text.secondary">
                  ÂM LỊCH
                </Typography>

                <Typography variant="h5" fontWeight="bold">
                  {todayLunar.day}/{Math.abs(todayLunar.month)}
                </Typography>

                <Typography color="text.secondary">
                  Năm {todayLunar.yearText}
                </Typography>
              </Box>
            </Stack>
          )}
        </Paper>

        {/* COUNTDOWN TẾT */}
        {settings.showCountdown && showCountdown && (
          <Paper
            sx={{
              p: 3,
              mb: 2,
              borderRadius: 3,
              textAlign: 'center',
              color: '#fff',
              background:
                'linear-gradient(135deg, #9f111c, #d32f2f, #71131b)',
              boxShadow: 5,
            }}
          >
            <Typography variant="h5" fontWeight="bold">
              🧧 ĐẾM NGƯỢC TẾT ĐINH MÙI 2027
            </Typography>

            <Typography variant="body2" sx={{ mt: 1 }}>
              Mùng 1 Tết: 06/02/2027
            </Typography>

            <Stack
              direction="row"
              justifyContent="center"
              spacing={{ xs: 1, sm: 3 }}
              mt={3}
              flexWrap="wrap"
            >
              {[
                ['Ngày', timeLeft.days],
                ['Giờ', timeLeft.hours],
                ['Phút', timeLeft.minutes],
                ['Giây', timeLeft.seconds],
              ].map(([label, value]) => (
                <Box
                  key={label}
                  sx={{
                    minWidth: { xs: 62, sm: 90 },
                    p: 1.5,
                    mb: 1,
                    borderRadius: 2,
                    background: 'rgba(255,255,255,0.15)',
                  }}
                >
                  <Typography
                    variant="h4"
                    fontWeight="bold"
                    color="#ffe082"
                  >
                    {formatNumber(Number(value))}
                  </Typography>

                  <Typography variant="body2">
                    {label}
                  </Typography>
                </Box>
              ))}
            </Stack>

            {timeLeft.days === 0 &&
              timeLeft.hours === 0 &&
              timeLeft.minutes === 0 &&
              timeLeft.seconds === 0 && (
                <Typography mt={2} fontWeight="bold">
                  Chúc mừng năm mới!
                </Typography>
              )}
          </Paper>
        )}

        {/* LỊCH ÂM DƯƠNG */}
        {settings.showLunarCalendar && (
          <Paper
            sx={{
              p: { xs: 1.5, sm: 2.5 },
              borderRadius: 3,
              background: 'rgba(255,255,255,0.94)',
              backdropFilter: 'blur(10px)',
            }}
          >
            <Stack
              direction="row"
              alignItems="center"
              justifyContent="space-between"
              mb={2}
            >
              <IconButton onClick={() => changeMonth(-1)}>
                <ChevronLeft />
              </IconButton>

              <Typography
                variant="h6"
                fontWeight="bold"
              >
                {monthName}
              </Typography>

              <IconButton onClick={() => changeMonth(1)}>
                <ChevronRight />
              </IconButton>
            </Stack>

            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
                gap: { xs: 0.5, sm: 1 },
              }}
            >
              {WEEK_DAYS.map((day, index) => (
                <Box
                  key={day}
                  sx={{
                    textAlign: 'center',
                    py: 1,
                    fontWeight: 'bold',
                    color: index === 6 ? 'error.main' : 'primary.main',
                    fontSize: { xs: 11, sm: 14 },
                  }}
                >
                  {day}
                </Box>
              ))}

              {calendarDays.map((date, index) => {
                if (!date) {
                  return <Box key={`empty-${index}`} />;
                }

                const lunar = getLunarDate(date);
                const today = isSameDate(date, now);
                const selected = isSameDate(date, selectedDate);
                const sunday = date.getDay() === 0;

                return (
                  <Box
                    key={date.toISOString()}
                    onClick={() => setSelectedDate(date)}
                    sx={{
                      minHeight: { xs: 57, sm: 76 },
                      borderRadius: 2,
                      p: { xs: 0.4, sm: 1 },
                      cursor: 'pointer',
                      border: selected
                        ? '2px solid #1976d2'
                        : '1px solid #e0e0e0',
                      background: today
                        ? '#e3f2fd'
                        : selected
                        ? '#f5faff'
                        : '#fff',
                      textAlign: 'center',
                      transition: '0.2s',
                      '&:hover': {
                        background: '#e3f2fd',
                      },
                    }}
                  >
                    <Typography
                      fontWeight="bold"
                      sx={{
                        fontSize: { xs: 14, sm: 18 },
                        color: sunday ? 'error.main' : 'text.primary',
                      }}
                    >
                      {date.getDate()}
                    </Typography>

                    <Typography
                      sx={{
                        fontSize: { xs: 10, sm: 12 },
                        color: 'text.secondary',
                      }}
                    >
                      {lunar.day}
                      {lunar.day === 1
                        ? `/${Math.abs(lunar.month)}`
                        : ''}
                    </Typography>
                  </Box>
                );
              })}
            </Box>

            {/* NGÀY ĐANG CHỌN */}
            <Paper
              variant="outlined"
              sx={{
                mt: 2,
                p: 2,
                borderRadius: 2,
                background: '#fffdf5',
              }}
            >
              <Typography fontWeight="bold" color="primary.main">
                Ngày được chọn
              </Typography>

              <Typography variant="h6" fontWeight="bold">
                {selectedDate.toLocaleDateString('vi-VN', {
                  weekday: 'long',
                  day: '2-digit',
                  month: '2-digit',
                  year: 'numeric',
                })}
              </Typography>

              <Typography color="text.secondary">
                Âm lịch: Ngày {selectedLunar.dayText},
                tháng {selectedLunar.monthText},
                năm {selectedLunar.yearText}
              </Typography>
            </Paper>

            <Typography
              variant="caption"
              color="text.secondary"
              display="block"
              mt={2}
            >
              Chú thích: Ngày dương hiển thị phía trên,
              ngày âm hiển thị phía dưới.
              Chạm vào một ngày để xem chi tiết.
            </Typography>
          </Paper>
        )}

        {/* NÚT ẨN HIỆN ĐẾM NGƯỢC */}
        {settings.showCountdown && (
          <Box textAlign="center" mt={2}>
            <Typography
              component="span"
              onClick={() => setShowCountdown(prev => !prev)}
              sx={{
                cursor: 'pointer',
                color: '#fff',
                fontWeight: 'bold',
                background: 'rgba(0,0,0,0.45)',
                px: 2,
                py: 1,
                borderRadius: 5,
                display: 'inline-block',
              }}
            >
              {showCountdown ? '👁 Ẩn đếm ngược' : '🎆 Hiện đếm ngược'}
            </Typography>
          </Box>
        )}
      </Box>
    </Box>
  );
};

export default DashboardPage;
