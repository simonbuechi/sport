import { memo } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import Typography from '@mui/material/Typography';
import Paper from '@mui/material/Paper';
import Divider from '@mui/material/Divider';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Button from '@mui/material/Button';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import EventNote from '@mui/icons-material/EventNote';
import { useTranslation } from 'react-i18next';
import type { ExerciseType, Workout } from '../../types';
import { summarizeExerciseSets } from '../../utils/fitness';
import { formatWeight, formatCount, parseLocalDate } from '../../utils/format';
import { formatDurationSeconds, formatPacePerKm } from '../../utils/cardioUtils';

interface ExerciseHistoryCardProps {
    workouts: Workout[];
    exerciseId: string;
    exerciseType?: ExerciseType;
}

const ExerciseHistoryCard = ({ workouts, exerciseId, exerciseType = 'strength' }: ExerciseHistoryCardProps) => {
    const navigate = useNavigate();
    const { t, i18n } = useTranslation();
    if (workouts.length === 0) return null;

    const recentWorkouts = workouts.slice(0, 3);

    return (
        <Paper variant="outlined" sx={{ p: { xs: 1.5, md: 3 } }}>
            <Typography variant="h6" gutterBottom>{t('exercises.trainingHistory')}</Typography>
            <Divider sx={{ mb: 2 }} />
            <List disablePadding>
                {recentWorkouts.map(workout => {
                    const exerciseData = workout.exercises.find(ex => ex.exerciseId === exerciseId);

                    return (
                        <ListItem
                            key={workout.id}
                            disablePadding
                            sx={{
                                mb: 2,
                                flexDirection: 'column',
                                alignItems: 'stretch',
                                cursor: 'pointer',
                                '&:hover': { bgcolor: 'action.hover' },
                                p: 1,
                                borderRadius: 1
                            }}
                            onClick={() => { void navigate(`/journal/${workout.id}`); }}
                        >
                            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 0.5 }}>
                                <EventNote fontSize="small" color="primary" />
                                <Typography variant="body2" sx={{ flexGrow: 1 }}>
                                    {parseLocalDate(workout.date).toLocaleDateString(i18n.language, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}
                                </Typography>
                            </Stack>

                            <Box sx={{ ml: 3.5 }}>
                                <Typography variant="body2">
                                    {(() => {
                                        if (exerciseType === 'cardio' || workout.sessionType === 'cardio') {
                                            const parts: string[] = [];
                                            if (workout.length !== undefined) parts.push(`${String(workout.length)} ${t('common.unitMin')}`);
                                            if (workout.cardio?.distanceKm !== undefined) parts.push(`${String(workout.cardio.distanceKm)} ${t('journal.unitKm')}`);
                                            const pace = formatPacePerKm(workout.length, workout.cardio?.distanceKm);
                                            if (pace) parts.push(pace);
                                            if (parts.length > 0) return parts.join(' • ');
                                        }
                                        if (!exerciseData) return workout.title ?? t('journal.workout');
                                        if (exerciseType === 'flexibility' || workout.sessionType === 'flexibility') {
                                            const totalHold = exerciseData.sets.reduce((acc, s) => acc + (s.durationSeconds ?? 0), 0);
                                            const { totalReps } = summarizeExerciseSets(exerciseData.sets);
                                            const parts: string[] = [];
                                            if (totalHold > 0) parts.push(`${t('journal.totalHoldTime')}: ${formatDurationSeconds(totalHold)}`);
                                            if (totalReps > 0) parts.push(`${t('journal.reps')}: ${formatCount(totalReps)}`);
                                            parts.push(t('journal.setsCount', { count: exerciseData.sets.length }));
                                            return parts.join(' • ');
                                        }
                                        const { totalReps, totalVolume, max1RM } = summarizeExerciseSets(exerciseData.sets);
                                        return `1RM: ${formatWeight(Math.round(max1RM))}kg, ${t('journal.reps')}: ${formatCount(totalReps)}, ${t('journal.volume')}: ${formatWeight(totalVolume)}kg`;
                                    })()}
                                </Typography>
                            </Box>
                        </ListItem>
                    );
                })}
            </List>
            <Button
                component={RouterLink}
                to={`/exercises/${exerciseId}/history`}
                variant="outlined"
                fullWidth
                size="small"
                sx={{ mt: 1 }}
            >
                {t('exercises.fullHistory')}
            </Button>
        </Paper>
    );
};

export default memo(ExerciseHistoryCard);
