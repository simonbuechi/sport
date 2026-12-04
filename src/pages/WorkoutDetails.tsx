import { useState, useEffect, useMemo } from 'react';
import PageLoader from '../components/common/PageLoader';
import PageHeader from '../components/common/PageHeader';
import { useNavigate, useParams, Link as RouterLink } from 'react-router-dom';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import Paper from '@mui/material/Paper';
import Grid from '@mui/material/Grid';
import Button from '@mui/material/Button';
import Alert from '@mui/material/Alert';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemAvatar from '@mui/material/ListItemAvatar';
import ListItemText from '@mui/material/ListItemText';
import Divider from '@mui/material/Divider';
import EditIcon from '@mui/icons-material/Edit';
import Avatar from '@mui/material/Avatar';
import Chip from '@mui/material/Chip';
import Tooltip from '@mui/material/Tooltip';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import DescriptionIcon from '@mui/icons-material/Description';
import LinkIcon from '@mui/icons-material/Link';
import Stack from '@mui/material/Stack';

import { useAuth } from '../context/AuthContext';
import { useExercises } from '../context/ExercisesContext';
import { useWorkouts } from '../context/WorkoutsContext';
import { useUserProfile } from '../context/UserProfileContext';
import { getWorkoutById } from '../services/db';
import { formatWeight, formatCount, formatNumber, parseLocalDate } from '../utils/format';
import { calculate1RM, summarizeExerciseSets } from '../utils/fitness';
import { useTranslation } from 'react-i18next';
import type { Exercise, Workout, WorkoutExercise } from '../types';
import { groupExercisesIntoBlocks, type SupersetGroup } from '../utils/supersetUtils';
import { getDisplayedExertion } from '../utils/exertionUtils';
import { formatPacePerKm, formatSpeedKmh, formatDurationSeconds } from '../utils/cardioUtils';

const WorkoutDetails = () => {
    const { t, i18n } = useTranslation();
    const { profile } = useUserProfile();
    const isExertionEnabled = Boolean(profile?.settings?.enableExertionTracking);
    const exertionMode = profile?.settings?.exertionMode ?? 'rpe';
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { currentUser } = useAuth();
    const { exercises, loading: exercisesLoading } = useExercises();
    const { entries, templates, loading: sessionsLoading } = useWorkouts();

    const contextWorkout = useMemo(() => entries.find(e => e.id === id) ?? null, [entries, id]);
    const [fetchedWorkout, setFetchedWorkout] = useState<{ id: string; data: Workout | null } | null>(null);

    const needsDirectFetch = Boolean(
        currentUser && id && !sessionsLoading && !contextWorkout && fetchedWorkout?.id !== id
    );

    useEffect(() => {
        if (!currentUser || !id || sessionsLoading || contextWorkout) return;
        let cancelled = false;
        void getWorkoutById(currentUser.uid, id)
            .then((result) => {
                if (!cancelled) setFetchedWorkout({ id, data: result });
            })
            .catch(() => {
                if (!cancelled) setFetchedWorkout({ id, data: null });
            });
        return () => {
            cancelled = true;
        };
    }, [currentUser, id, sessionsLoading, contextWorkout]);

    const workout = contextWorkout ?? (fetchedWorkout && fetchedWorkout.id === id ? fetchedWorkout.data : null);
    const loading = sessionsLoading || needsDirectFetch;

    const exerciseMap = useMemo<Record<string, Exercise | undefined>>(() => {
        const map: Record<string, Exercise> = {};
        for (const ex of exercises) {
            map[ex.id] = ex;
        }
        return map;
    }, [exercises]);

    const exerciseBlocks = useMemo<SupersetGroup<WorkoutExercise>[]>(() => {
        if (!workout) return [];
        return groupExercisesIntoBlocks<WorkoutExercise>(workout.exercises);
    }, [workout]);

    const referencedTemplate = useMemo(() => {
        if (!workout?.templateId) return null;
        return templates.find(tpl => tpl.id === workout.templateId) ?? null;
    }, [workout, templates]);

    const error = useMemo(() => {
        if (!currentUser || loading) return '';
        return !workout ? t('journal.workoutNotFound') : '';
    }, [currentUser, loading, workout, t]);

    const stats = useMemo(() => {
        if (!workout) return null;
        const workoutExercises = workout.exercises;

        const totals = workoutExercises.reduce((acc, we) => {
            const { totalVolume, totalReps } = summarizeExerciseSets(we.sets);
            return {
                volume: acc.volume + totalVolume,
                reps: acc.reps + totalReps,
                sets: acc.sets + we.sets.length,
                exercises: acc.exercises + 1
            };
        }, { volume: 0, reps: 0, sets: 0, exercises: 0 });

        // Single-pass historical max 1RM calculation across loaded entries
        const targetIds = new Set(workoutExercises.map(we => we.exerciseId));
        const prs: Record<string, number> = {};
        for (const exId of targetIds) {
            prs[exId] = 0;
        }

        for (const entry of entries) {
            if (entry.id === id) continue;
            for (const ewe of entry.exercises) {
                if (!targetIds.has(ewe.exerciseId)) continue;
                const { max1RM } = summarizeExerciseSets(ewe.sets);
                if (max1RM > prs[ewe.exerciseId]) {
                    prs[ewe.exerciseId] = max1RM;
                }
            }
        }

        return { totals, prs };
    }, [workout, entries, id]);

    if (loading || (exercisesLoading && exercises.length === 0)) {
        return <PageLoader />;
    }

    if (error || !workout || !stats) {
        return (
            <Container maxWidth="lg">
                <PageHeader title={t('journal.workoutDetails')} backTo="/journal" />
                <Alert severity="error">{error || t('journal.workoutNotFound')}</Alert>
            </Container>
        );
    }

    const isMobility = workout.sessionType === 'flexibility';
    const isCardio = workout.sessionType === 'cardio';
    const isOther = workout.sessionType === 'other';

    const totalHoldSec = workout.exercises.reduce(
        (acc, we) => acc + we.sets.reduce((sAcc, s) => sAcc + (s.durationSeconds ?? 0), 0),
        0
    );
    const cardioPace = formatPacePerKm(workout.length, workout.cardio?.distanceKm);
    const cardioSpeed = formatSpeedKmh(workout.length, workout.cardio?.distanceKm);

    const renderExerciseCard = (we: WorkoutExercise, tag?: string) => {
        const exercise = exerciseMap[we.exerciseId];
        const { totalVolume, totalReps } = summarizeExerciseSets(we.sets);
        const exerciseHoldSec = we.sets.reduce((acc, s) => acc + (s.durationSeconds ?? 0), 0);
        const mobilitySecondaryParts: string[] = [];
        if (exerciseHoldSec > 0) mobilitySecondaryParts.push(`${t('journal.totalHoldTime')}: ${formatDurationSeconds(exerciseHoldSec)}`);
        if (totalReps > 0) mobilitySecondaryParts.push(`${t('journal.reps')}: ${String(totalReps)}`);

        return (
            <Paper key={we.exerciseId} sx={{ p: 0, mb: tag ? 1.5 : 0 }}>
                <List sx={{ p: 0 }}>
                    <ListItem
                        component={RouterLink}
                        to={`/exercises/${we.exerciseId}`}
                        sx={{
                            textDecoration: 'none',
                            color: 'inherit',
                            '&:hover': { bgcolor: 'action.hover' },
                            p: 2
                        }}
                    >
                        <ListItemAvatar sx={{ mr: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
                            {tag && (
                                <Chip
                                    label={tag}
                                    size="small"
                                    color="primary"
                                    sx={{ height: 24, fontWeight: 500, fontSize: '0.8rem' }}
                                />
                            )}
                            <Avatar
                                src={exercise?.icon_url ? `${import.meta.env.BASE_URL}exercises/${exercise.icon_url}` : undefined}
                                sx={{ width: 48, height: 48 }}
                            >
                                {exercise?.name.charAt(0)}
                            </Avatar>
                        </ListItemAvatar>
                        <ListItemText
                            primary={<Typography variant="h6">{exercise?.name ?? t('journal.unknownExercise')}</Typography>}
                            secondary={
                                isMobility
                                    ? (mobilitySecondaryParts.join(' • ') || t('journal.setsCount', { count: we.sets.length }))
                                    : `${t('journal.totalVolume')}: ${formatNumber(totalVolume)} kg • ${t('journal.reps')}: ${String(totalReps)}`
                            }
                        />
                    </ListItem>
                </List>

                <Box sx={{ p: 2, pt: 0 }}>
                    {we.note && (
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 2, pl: 1, borderLeft: '2px solid', borderColor: 'primary.main' }}>
                            {we.note}
                        </Typography>
                    )}

                    <Box sx={{ pl: { xs: 0, sm: 1 } }}>
                        {isMobility ? (
                            <>
                                <Grid container spacing={2} sx={{ fontWeight: 500, mb: 1, color: 'text.secondary', display: { xs: 'none', sm: 'flex' } }}>
                                    <Grid size={1.5}>{t('journal.set')}</Grid>
                                    <Grid size={3}>{t('journal.holdSec')}</Grid>
                                    <Grid size={3}>{t('journal.reps')}</Grid>
                                    <Grid size={4.5}>{t('journal.notes')}</Grid>
                                </Grid>
                                {we.sets.map((set, idx) => (
                                    <Box key={set.id}>
                                        <Divider sx={{ my: 1, display: { xs: 'block', sm: 'none' } }} />
                                        <Grid container spacing={2} sx={{ alignItems: 'center', py: 0.5 }}>
                                            <Grid size={{ xs: 12, sm: 1.5 }}>
                                                <Typography variant="body2" sx={{ fontWeight: { xs: 500, sm: 400 } }}>
                                                    {idx + 1}
                                                </Typography>
                                            </Grid>
                                            <Grid size={{ xs: 6, sm: 3 }}>
                                                <Typography variant="body1">
                                                    <Box component="span" sx={{ display: { sm: 'none' }, color: 'text.secondary', mr: 1 }}>{t('journal.holdSec')}:</Box>
                                                    {set.durationSeconds !== undefined ? `${String(set.durationSeconds)}${t('journal.unitSec')}` : '-'}
                                                </Typography>
                                            </Grid>
                                            <Grid size={{ xs: 6, sm: 3 }}>
                                                <Typography variant="body1">
                                                    <Box component="span" sx={{ display: { sm: 'none' }, color: 'text.secondary', mr: 1 }}>{t('journal.reps')}:</Box>
                                                    {set.reps !== undefined ? formatCount(set.reps) : '-'}
                                                </Typography>
                                            </Grid>
                                            <Grid size={{ xs: 12, sm: 4.5 }}>
                                                {set.notes && (
                                                    <Typography variant="body2" color="text.secondary">
                                                        <Box component="span" sx={{ display: { sm: 'none' }, fontWeight: 500, mr: 1 }}>{t('journal.notes')}:</Box>
                                                        {set.notes}
                                                    </Typography>
                                                )}
                                            </Grid>
                                        </Grid>
                                    </Box>
                                ))}
                            </>
                        ) : (
                            <>
                                <Grid container spacing={2} sx={{ fontWeight: 500, mb: 1, color: 'text.secondary', display: { xs: 'none', sm: 'flex' } }}>
                                    <Grid size={1}>{t('journal.set')}</Grid>
                                    <Grid size={isExertionEnabled ? 2 : 2.5}>{t('journal.weight')}</Grid>
                                    <Grid size={isExertionEnabled ? 2 : 2.5}>{t('journal.reps')}</Grid>
                                    {isExertionEnabled && (
                                        <Grid size={2}>{exertionMode === 'rpe' ? t('exertion.labelRpe') : t('exertion.labelRir')}</Grid>
                                    )}
                                    <Grid size={isExertionEnabled ? 2.5 : 3}>{t('exercises.estimated1RM')}</Grid>
                                    <Grid size={isExertionEnabled ? 2.5 : 3}>{t('journal.notes')}</Grid>
                                </Grid>
                                {we.sets.map((set, idx) => {
                                    const oneRM = calculate1RM(set.weight ?? 0, set.reps ?? 0);
                                    const isPR = oneRM > 0 && oneRM > stats.prs[we.exerciseId];

                                    return (
                                        <Box key={set.id}>
                                            <Divider sx={{ my: 1, display: { xs: 'block', sm: 'none' } }} />
                                            <Grid container spacing={2} sx={{ alignItems: 'center', py: 0.5 }}>
                                                <Grid size={{ xs: 12, sm: 1 }}>
                                                    <Typography variant="body2" sx={{ fontWeight: { xs: 500, sm: 400 } }}>
                                                        {idx + 1}
                                                    </Typography>
                                                </Grid>
                                                <Grid size={{ xs: isExertionEnabled ? 4 : 6, sm: isExertionEnabled ? 2 : 2.5 }}>
                                                    <Typography variant="body1">
                                                        <Box component="span" sx={{ display: { sm: 'none' }, color: 'text.secondary', mr: 1 }}>{t('journal.weight')}:</Box>
                                                        {formatWeight(set.weight ?? 0)}
                                                    </Typography>
                                                </Grid>
                                                <Grid size={{ xs: isExertionEnabled ? 4 : 6, sm: isExertionEnabled ? 2 : 2.5 }}>
                                                    <Typography variant="body1">
                                                        <Box component="span" sx={{ display: { sm: 'none' }, color: 'text.secondary', mr: 1 }}>{t('journal.reps')}:</Box>
                                                        {formatCount(set.reps ?? 0)}
                                                    </Typography>
                                                </Grid>
                                                {isExertionEnabled && (
                                                    <Grid size={{ xs: 4, sm: 2 }}>
                                                        <Typography variant="body1">
                                                            <Box component="span" sx={{ display: { sm: 'none' }, color: 'text.secondary', mr: 1 }}>
                                                                {exertionMode === 'rpe' ? t('exertion.labelRpe') : t('exertion.labelRir')}:
                                                            </Box>
                                                            {getDisplayedExertion(set, exertionMode) ?? '-'}
                                                        </Typography>
                                                    </Grid>
                                                )}
                                                <Grid size={{ xs: 12, sm: isExertionEnabled ? 2.5 : 3 }}>
                                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                        <Typography variant="body1">
                                                            <Box component="span" sx={{ display: { sm: 'none' }, color: 'text.secondary', mr: 1 }}>{t('exercises.estimated1RM')}:</Box>
                                                            {oneRM > 0 ? `${formatWeight(oneRM)} kg` : '-'}
                                                        </Typography>
                                                        {isPR && (
                                                            <Tooltip title={t('journal.personalRecordTooltip')} arrow>
                                                                <Chip
                                                                    label={t('journal.personalRecordBadge')}
                                                                    size="small"
                                                                    color="primary"
                                                                    icon={<TrendingUpIcon />}
                                                                    sx={{ height: 20, '& .MuiChip-label': { px: 1, fontSize: '0.65rem' } }}
                                                                />
                                                            </Tooltip>
                                                        )}
                                                    </Box>
                                                </Grid>
                                                <Grid size={{ xs: 12, sm: isExertionEnabled ? 2.5 : 3 }}>
                                                    {set.notes && (
                                                        <Typography variant="body2" color="text.secondary">
                                                            <Box component="span" sx={{ display: { sm: 'none' }, fontWeight: 500, mr: 1 }}>{t('journal.notes')}:</Box>
                                                            {set.notes}
                                                        </Typography>
                                                    )}
                                                </Grid>
                                            </Grid>
                                        </Box>
                                    );
                                })}
                            </>
                        )}
                    </Box>
                </Box>
            </Paper>
        );
    };

    return (
        <Container maxWidth="lg">
            <PageHeader
                title={workout.title?.trim() ? workout.title.trim() : t('journal.workoutDetails')}
                backTo="/journal"
                actions={
                    <Button
                        variant="contained"
                        startIcon={<EditIcon />}
                        onClick={() => { void navigate(`/journal/${id ?? ''}/edit`); }}
                    >
                        {t('common.edit')}
                    </Button>
                }
            />

            <Grid container spacing={3}>
                    {/* Summary Card */}
                    <Grid size={{ xs: 12, md: 4 }}>
                        <Paper sx={{ p: 3, height: '100%' }}>
                            <Typography variant="h6" sx={{ mb: 2 }}>{t('journal.summary')}</Typography>
                            <Grid container spacing={2}>
                                <Grid size={12}>
                                    <Typography variant="caption" color="text.secondary">{t('journal.dateTime')}</Typography>
                                    <Typography variant="body1">
                                        {parseLocalDate(workout.date).toLocaleDateString(i18n.language, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                                        {workout.time && ` • ${workout.time}`}
                                    </Typography>
                                </Grid>
                                <Grid size={12}>
                                    <Typography variant="caption" color="text.secondary">{t('journal.workoutType')}</Typography>
                                    <Typography variant="body1" sx={{ textTransform: 'capitalize' }}>
                                        {workout.sessionType ? t(`exerciseTypes.${workout.sessionType}`, { defaultValue: workout.sessionType }) : '-'}
                                    </Typography>
                                </Grid>
                                {workout.length !== undefined && (
                                    <Grid size={12}>
                                        <Typography variant="caption" color="text.secondary">{t('journal.duration')}</Typography>
                                        <Typography variant="body1">{workout.length} {t('common.unitMin')}</Typography>
                                    </Grid>
                                )}
                                {workout.intensity !== undefined && (
                                    <Grid size={12}>
                                        <Typography variant="caption" color="text.secondary">{t('journal.metricIntensity')}</Typography>
                                        <Typography variant="body1">{workout.intensity} / 5</Typography>
                                    </Grid>
                                )}
                                {workout.cardio?.avgPulse !== undefined && (
                                    <Grid size={12}>
                                        <Typography variant="caption" color="text.secondary">{t('journal.avgPulse')}</Typography>
                                        <Typography variant="body1">{workout.cardio.avgPulse} {t('journal.bpm')}</Typography>
                                    </Grid>
                                )}
                                {workout.maxPulse !== undefined && (
                                    <Grid size={12}>
                                        <Typography variant="caption" color="text.secondary">{t('journal.maxPulse')}</Typography>
                                        <Typography variant="body1">{workout.maxPulse} {t('journal.bpm')}</Typography>
                                    </Grid>
                                )}
                                {workout.comment && (
                                    <Grid size={12}>
                                        <Typography variant="caption" color="text.secondary">{t('journal.notes')}</Typography>
                                        <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap' }}>{workout.comment}</Typography>
                                    </Grid>
                                )}
                                {workout.templateId && (
                                    <Grid size={12}>
                                        <Typography variant="caption" color="text.secondary">{t('journal.selectTemplate')}</Typography>
                                        <Box sx={{ mt: 0.5 }}>
                                            <Chip
                                                icon={<DescriptionIcon fontSize="small" />}
                                                label={referencedTemplate?.name ?? t('journal.referencedTemplate', { name: '' })}
                                                variant="outlined"
                                                color="primary"
                                                clickable
                                                onClick={() => { void navigate('/routines/templates'); }}
                                            />
                                        </Box>
                                    </Grid>
                                )}
                            </Grid>
                        </Paper>
                    </Grid>

                    {/* Stats Dashboard (Type-Aware) */}
                    <Grid size={{ xs: 12, md: 8 }}>
                        <Paper sx={{ p: 3, height: '100%' }}>
                            <Typography variant="h6" sx={{ mb: 3 }}>
                                {isCardio ? t('journal.cardioMetrics') : t('journal.performanceMetrics')}
                            </Typography>

                            {isCardio ? (
                                <Grid container spacing={2.5}>
                                    {workout.cardio?.distanceKm !== undefined && (
                                        <Grid size={{ xs: 6, sm: 4 }}>
                                            <Box sx={{ textAlign: 'center' }}>
                                                <Typography variant="h4" color="primary" sx={{ fontWeight: 600 }}>
                                                    {workout.cardio.distanceKm}
                                                </Typography>
                                                <Typography variant="caption" color="text.secondary">{t('journal.distanceKm')}</Typography>
                                            </Box>
                                        </Grid>
                                    )}
                                    {cardioPace && (
                                        <Grid size={{ xs: 6, sm: 4 }}>
                                            <Box sx={{ textAlign: 'center' }}>
                                                <Typography variant="h4" color="primary" sx={{ fontWeight: 600 }}>
                                                    {cardioPace}
                                                </Typography>
                                                <Typography variant="caption" color="text.secondary">{t('journal.avgPace')}</Typography>
                                            </Box>
                                        </Grid>
                                    )}
                                    {cardioSpeed && (
                                        <Grid size={{ xs: 6, sm: 4 }}>
                                            <Box sx={{ textAlign: 'center' }}>
                                                <Typography variant="h4" color="primary" sx={{ fontWeight: 600 }}>
                                                    {cardioSpeed}
                                                </Typography>
                                                <Typography variant="caption" color="text.secondary">{t('journal.avgSpeed')}</Typography>
                                            </Box>
                                        </Grid>
                                    )}
                                    {workout.cardio?.elevationM !== undefined && (
                                        <Grid size={{ xs: 6, sm: 4 }}>
                                            <Box sx={{ textAlign: 'center' }}>
                                                <Typography variant="h4" color="primary" sx={{ fontWeight: 600 }}>
                                                    {workout.cardio.elevationM} m
                                                </Typography>
                                                <Typography variant="caption" color="text.secondary">{t('journal.elevationM')}</Typography>
                                            </Box>
                                        </Grid>
                                    )}
                                    {workout.cardio?.calories !== undefined && (
                                        <Grid size={{ xs: 6, sm: 4 }}>
                                            <Box sx={{ textAlign: 'center' }}>
                                                <Typography variant="h4" color="primary" sx={{ fontWeight: 600 }}>
                                                    {workout.cardio.calories}
                                                </Typography>
                                                <Typography variant="caption" color="text.secondary">{t('journal.calories')}</Typography>
                                            </Box>
                                        </Grid>
                                    )}
                                </Grid>
                            ) : isOther ? (
                                <Stack spacing={2.5}>
                                    <Grid container spacing={2}>
                                        {workout.cardio?.distanceKm !== undefined && (
                                            <Grid size={{ xs: 6, sm: 4 }}>
                                                <Box sx={{ textAlign: 'center' }}>
                                                    <Typography variant="h4" color="primary" sx={{ fontWeight: 600 }}>
                                                        {workout.cardio.distanceKm} {t('journal.unitKm')}
                                                    </Typography>
                                                    <Typography variant="caption" color="text.secondary">{t('journal.metricDistance')}</Typography>
                                                </Box>
                                            </Grid>
                                        )}
                                        {workout.cardio?.calories !== undefined && (
                                            <Grid size={{ xs: 6, sm: 4 }}>
                                                <Box sx={{ textAlign: 'center' }}>
                                                    <Typography variant="h4" color="primary" sx={{ fontWeight: 600 }}>
                                                        {workout.cardio.calories}
                                                    </Typography>
                                                    <Typography variant="caption" color="text.secondary">{t('journal.calories')}</Typography>
                                                </Box>
                                            </Grid>
                                        )}
                                        {workout.cardio?.elevationM !== undefined && (
                                            <Grid size={{ xs: 6, sm: 4 }}>
                                                <Box sx={{ textAlign: 'center' }}>
                                                    <Typography variant="h4" color="primary" sx={{ fontWeight: 600 }}>
                                                        {workout.cardio.elevationM} m
                                                    </Typography>
                                                    <Typography variant="caption" color="text.secondary">{t('journal.elevationM')}</Typography>
                                                </Box>
                                            </Grid>
                                        )}
                                    </Grid>

                                    {workout.customMetrics && workout.customMetrics.length > 0 && (
                                        <Box>
                                            <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1.5 }}>
                                                {t('journal.customMetrics')}
                                            </Typography>
                                            <Stack spacing={1}>
                                                {workout.customMetrics.map((m) => (
                                                    <Box
                                                        key={m.id}
                                                        sx={{
                                                            display: 'flex',
                                                            justifyContent: 'space-between',
                                                            alignItems: 'center',
                                                            py: 1,
                                                            px: 1.5,
                                                            borderRadius: 1.5,
                                                            bgcolor: 'action.hover',
                                                        }}
                                                    >
                                                        <Typography variant="body2" color="text.secondary">
                                                            {m.label || '—'}
                                                        </Typography>
                                                        <Typography variant="body1" sx={{ fontWeight: 500 }}>
                                                            {m.value}{m.unit ? ` ${m.unit}` : ''}
                                                        </Typography>
                                                    </Box>
                                                ))}
                                            </Stack>
                                        </Box>
                                    )}
                                </Stack>
                            ) : isMobility ? (
                                <Grid container spacing={2}>
                                    <Grid size={{ xs: 6, sm: 3 }}>
                                        <Box sx={{ textAlign: 'center' }}>
                                            <Typography variant="h4" color="primary" sx={{ fontWeight: 600 }}>
                                                {formatDurationSeconds(totalHoldSec)}
                                            </Typography>
                                            <Typography variant="caption" color="text.secondary">{t('journal.totalHoldTime')}</Typography>
                                        </Box>
                                    </Grid>
                                    <Grid size={{ xs: 6, sm: 3 }}>
                                        <Box sx={{ textAlign: 'center' }}>
                                            <Typography variant="h4" color="primary" sx={{ fontWeight: 600 }}>{stats.totals.sets}</Typography>
                                            <Typography variant="caption" color="text.secondary">{t('journal.totalSets')}</Typography>
                                        </Box>
                                    </Grid>
                                    <Grid size={{ xs: 6, sm: 3 }}>
                                        <Box sx={{ textAlign: 'center' }}>
                                            <Typography variant="h4" color="primary" sx={{ fontWeight: 600 }}>{stats.totals.reps}</Typography>
                                            <Typography variant="caption" color="text.secondary">{t('journal.totalReps')}</Typography>
                                        </Box>
                                    </Grid>
                                    <Grid size={{ xs: 6, sm: 3 }}>
                                        <Box sx={{ textAlign: 'center' }}>
                                            <Typography variant="h4" color="primary" sx={{ fontWeight: 600 }}>{stats.totals.exercises}</Typography>
                                            <Typography variant="caption" color="text.secondary">{t('journal.totalExercises')}</Typography>
                                        </Box>
                                    </Grid>
                                </Grid>
                            ) : (
                                <>
                                    <Grid container spacing={2}>
                                        <Grid size={{ xs: 6, sm: 3 }}>
                                            <Box sx={{ textAlign: 'center' }}>
                                                <Typography variant="h4" color="primary" sx={{ fontWeight: 600 }}>{formatNumber(stats.totals.volume)}</Typography>
                                                <Typography variant="caption" color="text.secondary">{t('journal.totalVolume')} (kg)</Typography>
                                            </Box>
                                        </Grid>
                                        <Grid size={{ xs: 6, sm: 3 }}>
                                            <Box sx={{ textAlign: 'center' }}>
                                                <Typography variant="h4" color="primary" sx={{ fontWeight: 600 }}>{stats.totals.sets}</Typography>
                                                <Typography variant="caption" color="text.secondary">{t('journal.totalSets')}</Typography>
                                            </Box>
                                        </Grid>
                                        <Grid size={{ xs: 6, sm: 3 }}>
                                            <Box sx={{ textAlign: 'center' }}>
                                                <Typography variant="h4" color="primary" sx={{ fontWeight: 600 }}>{stats.totals.reps}</Typography>
                                                <Typography variant="caption" color="text.secondary">{t('journal.totalReps')}</Typography>
                                            </Box>
                                        </Grid>
                                        <Grid size={{ xs: 6, sm: 3 }}>
                                            <Box sx={{ textAlign: 'center' }}>
                                                <Typography variant="h4" color="primary" sx={{ fontWeight: 600 }}>{stats.totals.exercises}</Typography>
                                                <Typography variant="caption" color="text.secondary">{t('journal.totalExercises')}</Typography>
                                            </Box>
                                        </Grid>
                                    </Grid>
                                    <Box sx={{ mt: 4, height: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'action.hover', border: '1px dashed', borderColor: 'divider', borderRadius: 1 }}>
                                        <Typography variant="body2" color="text.secondary">{t('journal.intensityChartsComingSoon')}</Typography>
                                    </Box>
                                </>
                            )}
                        </Paper>
                    </Grid>

                    {/* Exercises List */}
                    {exerciseBlocks.length > 0 && (
                        <Grid size={12}>
                            <Typography variant="h5" sx={{ mt: 2, mb: 2 }}>{t('nav.exercises')}</Typography>
                            <Grid container spacing={2}>
                                {exerciseBlocks.map((block: SupersetGroup<WorkoutExercise>, blockIdx: number) => {
                                    if (block.isSuperset) {
                                        return (
                                            <Grid size={12} key={`superset-${block.supersetId ?? String(blockIdx)}`}>
                                                <Paper
                                                    variant="outlined"
                                                    sx={{
                                                        p: { xs: 1.5, sm: 2 },
                                                        borderLeft: '4px solid',
                                                        borderColor: 'primary.main',
                                                        bgcolor: 'action.hover',
                                                        borderRadius: 2
                                                    }}
                                                >
                                                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5, pb: 1, borderBottom: '1px solid', borderColor: 'divider' }}>
                                                        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                                                            <Chip
                                                                icon={<LinkIcon fontSize="small" />}
                                                                label={t('supersets.supersetTitle', { letter: block.letter })}
                                                                size="small"
                                                                color="primary"
                                                                sx={{ fontWeight: 500 }}
                                                            />
                                                            {block.note && (
                                                                <Typography
                                                                    variant="body2"
                                                                    sx={{ color: 'text.secondary', fontStyle: 'italic' }}
                                                                >
                                                                    &ldquo;{block.note}&rdquo;
                                                                </Typography>
                                                            )}
                                                        </Stack>
                                                    </Box>

                                                    {block.items.map(({ item, tag }) => renderExerciseCard(item, tag))}
                                                </Paper>
                                            </Grid>
                                        );
                                    }

                                    const { item } = block.items[0];
                                    return (
                                        <Grid size={12} key={item.exerciseId}>
                                            {renderExerciseCard(item)}
                                        </Grid>
                                    );
                                })}
                            </Grid>
                        </Grid>
                    )}
                </Grid>
        </Container>
    );
};

export default WorkoutDetails;
