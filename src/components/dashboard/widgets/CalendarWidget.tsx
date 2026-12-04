import { useState, useMemo, memo } from 'react';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Grid from '@mui/material/Grid';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import KeyboardArrowLeft from '@mui/icons-material/KeyboardArrowLeft';
import KeyboardArrowRight from '@mui/icons-material/KeyboardArrowRight';
import { alpha } from '@mui/material/styles';
import { useWorkouts } from '../../../context/WorkoutsContext';

import { useTranslation } from 'react-i18next';

const CalendarWidget = () => {
    const { entries } = useWorkouts();
    const { t, i18n } = useTranslation();
    const lang = i18n.language || 'en';
    const today = new Date();
    const [viewDate, setViewDate] = useState(new Date(today.getFullYear(), today.getMonth(), 1));

    const monthName = viewDate.toLocaleString(lang, { month: 'long' });
    const year = viewDate.getFullYear();

    // Days in month
    const daysInMonth = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 0).getDate();
    const firstDayOfMonth = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1).getDay(); // 0 is Sunday
    
    // Normalize to Monday start: 0=Mon, 1=Tue, ..., 6=Sun
    const firstDayAdjusted = firstDayOfMonth === 0 ? 6 : firstDayOfMonth - 1;

    const workoutsByDate = useMemo(() => {
        const map = new Map<string, string[]>();
        for (const e of entries) {
            const key = e.date.split('T')[0];
            const label = e.title?.trim()
                ? e.title.trim()
                : t(`exerciseTypes.${e.sessionType ?? 'strength'}`, { defaultValue: e.sessionType ?? 'strength' });
            const existing = map.get(key) ?? [];
            existing.push(label);
            map.set(key, existing);
        }
        return map;
    }, [entries, t]);

    const days = [];
    // Padding for first day
    for (let i = 0; i < firstDayAdjusted; i++) {
        days.push(<Box key={`pad-${String(i)}`} sx={{ p: 1 }} />);
    }

    const monthStr = String(viewDate.getMonth() + 1).padStart(2, '0');
    for (let day = 1; day <= daysInMonth; day++) {
        const dayStr = String(day).padStart(2, '0');
        const fullDateStr = `${String(viewDate.getFullYear())}-${monthStr}-${dayStr}`;
        const dayWorkouts = workoutsByDate.get(fullDateStr);
        const hasWorkout = Boolean(dayWorkouts && dayWorkouts.length > 0);
        const isToday = today.getDate() === day && today.getMonth() === viewDate.getMonth() && today.getFullYear() === viewDate.getFullYear();

        const dayCell = (
            <Box
                key={day}
                sx={{
                    textAlign: 'center',
                    borderRadius: '50%',
                    width: '28px',
                    height: '28px',
                    lineHeight: '28px',
                    margin: 'auto',
                    bgcolor: hasWorkout ? (theme) => alpha(theme.palette.primary.main, 0.15) : 'transparent',
                    color: hasWorkout ? 'primary.main' : 'text.primary',
                    border: isToday ? '1px solid' : 'none',
                    borderColor: 'primary.main',
                    fontWeight: isToday || hasWorkout ? 600 : 400,
                    fontSize: '0.75rem',
                    transition: 'all 0.2s',
                    '&:hover': {
                        bgcolor: hasWorkout ? (theme) => alpha(theme.palette.primary.main, 0.25) : 'action.hover',
                    }
                }}
            >
                {day}
            </Box>
        );

        days.push(
            dayWorkouts ? (
                <Tooltip key={day} title={dayWorkouts.join(' · ')} arrow>
                    {dayCell}
                </Tooltip>
            ) : dayCell
        );
    }

    const weekDays = useMemo(() => {
        const formatter = new Intl.DateTimeFormat(lang, { weekday: 'narrow' });
        return [0, 1, 2, 3, 4, 5, 6].map(i => {
            const d = new Date(2026, 0, 5 + i); // 2026-01-05 is a Monday
            return formatter.format(d);
        });
    }, [lang]);

    return (
        <Box sx={{ width: '100%' }}>
            <Stack direction="row" sx={{ mb: 0.5, justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="subtitle2" sx={{ color: 'text.primary', fontSize: '0.8rem' }}>
                    {monthName} {year}
                </Typography>
                <Stack direction="row">
                     <IconButton size="small" onClick={() => { setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1)); }}>
                        <KeyboardArrowLeft fontSize="small" sx={{ fontSize: '0.9rem' }} />
                     </IconButton>
                     <IconButton size="small" onClick={() => { setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1)); }}>
                        <KeyboardArrowRight fontSize="small" sx={{ fontSize: '0.9rem' }} />
                     </IconButton>
                </Stack>
            </Stack>
            <Grid container columns={7} spacing={0}>
                {weekDays.map((d, i) => (
                    <Grid key={i} size={1} sx={{ textAlign: 'center' }}>
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>{d}</Typography>
                    </Grid>
                ))}
                {days.map((d, i) => (
                    <Grid key={i} size={1} sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', py: 0.25 }}>
                        {d}
                    </Grid>
                ))}
            </Grid>
        </Box>
    );
};

export default memo(CalendarWidget);
