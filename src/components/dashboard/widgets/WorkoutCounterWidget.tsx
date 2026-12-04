import { memo, useMemo } from 'react';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import { useWorkouts } from '../../../context/WorkoutsContext';
import { parseLocalDate } from '../../../utils/format';
import type { SessionType } from '../../../types';
import { useTranslation } from 'react-i18next';

interface WorkoutCounterWidgetProps {
    sessionsInLast7Days: number;
}

const TYPE_ORDER: SessionType[] = ['strength', 'cardio', 'flexibility', 'other'];

const WorkoutCounterWidget = ({ sessionsInLast7Days }: WorkoutCounterWidgetProps) => {
    const { t } = useTranslation();
    const { entries } = useWorkouts();

    const typeBreakdown = useMemo(() => {
        if (sessionsInLast7Days === 0) return [];
        const cutoff = new Date();
        cutoff.setHours(0, 0, 0, 0);
        cutoff.setDate(cutoff.getDate() - 7);

        const counts: Partial<Record<SessionType, number>> = {};
        for (const entry of entries) {
            if (parseLocalDate(entry.date) >= cutoff) {
                const type: SessionType = entry.sessionType ?? 'strength';
                counts[type] = (counts[type] ?? 0) + 1;
            }
        }

        const activeTypes = TYPE_ORDER.filter(type => (counts[type] ?? 0) > 0);
        if (activeTypes.length <= 1) return [];

        return activeTypes.map(type => `${String(counts[type] ?? 0)} ${t(`exerciseTypes.${type}`, { defaultValue: type })}`);
    }, [entries, sessionsInLast7Days, t]);

    return (
        <Stack spacing={1}>
            <Box sx={{ display: 'flex', alignItems: 'baseline' }}>
                <Typography variant="h3" component="div" sx={{ fontWeight: 600, color: 'primary.main' }}>
                    {sessionsInLast7Days}
                </Typography>
                <Typography variant="h6" color="text.secondary" sx={{ ml: 1 }}>
                    {sessionsInLast7Days === 1 ? t('widgets.workout_one') : t('widgets.workout_other')}
                </Typography>
            </Box>
            <Typography variant="body2" color="text.secondary">
                {t('widgets.inLast7Days')}
            </Typography>
            {typeBreakdown.length > 0 && (
                <Typography variant="caption" color="text.secondary">
                    {typeBreakdown.join(' · ')}
                </Typography>
            )}
        </Stack>
    );
};

export default memo(WorkoutCounterWidget);
