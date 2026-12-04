import { useState, useMemo } from 'react';
import { useParams, useNavigate, Link as RouterLink } from 'react-router-dom';
import Typography from '@mui/material/Typography';
import Chip from '@mui/material/Chip';
import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import Alert from '@mui/material/Alert';
import Grid from '@mui/material/Grid';
import Autocomplete from '@mui/material/Autocomplete';
import MenuItem from '@mui/material/MenuItem';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import ListItemIcon from '@mui/material/ListItemIcon';
import Accordion from '@mui/material/Accordion';
import AccordionSummary from '@mui/material/AccordionSummary';
import AccordionDetails from '@mui/material/AccordionDetails';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import FormControlLabel from '@mui/material/FormControlLabel';
import Switch from '@mui/material/Switch';
import Tooltip from '@mui/material/Tooltip';
import { alpha } from '@mui/material/styles';

import LinkIcon from '@mui/icons-material/Link';
import LinkOffIcon from '@mui/icons-material/LinkOff';
import NoteAddIcon from '@mui/icons-material/NoteAdd';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutlined';
import DescriptionIcon from '@mui/icons-material/Description';
import StarIcon from '@mui/icons-material/Star';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import TuneIcon from '@mui/icons-material/Tune';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import FitnessCenterIcon from '@mui/icons-material/FitnessCenter';
import DirectionsRunIcon from '@mui/icons-material/DirectionsRun';
import DirectionsBikeIcon from '@mui/icons-material/DirectionsBike';
import PoolIcon from '@mui/icons-material/Pool';
import RowingIcon from '@mui/icons-material/Rowing';
import HikingIcon from '@mui/icons-material/Hiking';
import DirectionsWalkIcon from '@mui/icons-material/DirectionsWalk';
import BoltIcon from '@mui/icons-material/Bolt';
import SelfImprovementIcon from '@mui/icons-material/SelfImprovement';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';

import type { Exercise, SessionType, TrainingTemplate, WorkoutExercise } from '../types';
import { groupExercisesIntoBlocks, type SupersetGroup } from '../utils/supersetUtils';
import { CARDIO_ACTIVITY_KEYS, type CardioActivityKey } from '../utils/cardioUtils';
import WorkoutExerciseItem from '../components/journal/WorkoutExerciseItem';
import CardioWorkoutSection from '../components/journal/CardioWorkoutSection';
import OtherWorkoutSection from '../components/journal/OtherWorkoutSection';
import PageLoader from '../components/common/PageLoader';
import PageHeader from '../components/common/PageHeader';
import { sortTemplates } from '../utils/workoutUtils';
import { useWorkoutForm } from '../hooks/useWorkoutForm';
import { useUserProfile } from '../context/UserProfileContext';
import { useTranslation } from 'react-i18next';

const AVAILABLE_SESSION_TYPES: SessionType[] = ['strength', 'cardio', 'flexibility', 'other'];

const CARDIO_PRESET_EXERCISE_MAP: Partial<Record<CardioActivityKey, string>> = {
    running: 'outdoor-running',
    cycling: 'outdoor-cycling',
    swimming: 'freestyle-swimming',
    rowing: 'rowing-machine',
    hiking: 'hiking',
    walking: 'brisk-walking',
    hiit: 'sprint-intervals',
};

const getCardioActivityIcon = (activity: CardioActivityKey) => {
    switch (activity) {
        case 'running': return <DirectionsRunIcon color="primary" fontSize="small" />;
        case 'cycling': return <DirectionsBikeIcon color="primary" fontSize="small" />;
        case 'swimming': return <PoolIcon color="primary" fontSize="small" />;
        case 'rowing': return <RowingIcon color="primary" fontSize="small" />;
        case 'hiking': return <HikingIcon color="primary" fontSize="small" />;
        case 'walking': return <DirectionsWalkIcon color="primary" fontSize="small" />;
        case 'hiit': return <BoltIcon color="primary" fontSize="small" />;
        case 'custom': return <AddCircleOutlineIcon color="primary" fontSize="small" />;
    }
};

const WorkoutForm = () => {
    const { t } = useTranslation();
    const { profile } = useUserProfile();
    const isSupersetsEnabled = profile?.settings?.enableSupersets ?? true;

    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();

    const {
        title, setTitle,
        date, setDate,
        time, setTime,
        length, setLength,
        sessionType, setSessionType,
        intensity, setIntensity,
        localComment, setLocalComment,
        maxPulse, setMaxPulse,
        cardioExerciseId, setCardioExerciseId,
        distanceKm, setDistanceKm,
        avgPulse, setAvgPulse,
        elevationM, setElevationM,
        calories, setCalories,
        customMetrics,
        handleAddCustomMetric,
        handleUpdateCustomMetric,
        handleRemoveCustomMetric,
        sessionExercises,
        selectedTemplateId,
        isSetupComplete,
        autoFillFromLast, setAutoFillFromLast,
        autoSaveState,
        elapsedMinutes,
        error,
        loading, submitting,
        exercises, templates, activeProgram,
        exercisesLoading, profileLoading,
        isEditing, showTimer,
        handleCompleteSetup,
        handleAddExercise,
        handleRemoveExercise,
        handleAddSet,
        handleRemoveSet,
        handleUpdateSet,
        handleUpdateExerciseNote,
        handleMoveExercise,
        handleLinkWithNext,
        handleUnlinkSuperset,
        handleUnlinkEntireSuperset,
        handleUpdateSupersetNote,
        handleTemplateChange,
        handleSubmit,
        previousExercisesMap,
        DRAFT_KEY
    } = useWorkoutForm(id);

    const [editingSupersetId, setEditingSupersetId] = useState<string | null>(null);
    const [tempSupersetNote, setTempSupersetNote] = useState('');
    const [isTemplatePickerOpen, setIsTemplatePickerOpen] = useState(false);
    const [pendingTemplateId, setPendingTemplateId] = useState<string | null>(null);
    const [detailsExpanded, setDetailsExpanded] = useState<boolean>(false);

    const exerciseMap = useMemo<Record<string, Exercise | undefined>>(() => {
        const map: Record<string, Exercise> = {};
        for (const ex of exercises) {
            map[ex.id] = ex;
        }
        return map;
    }, [exercises]);

    const availableExercises = useMemo(() => {
        const selectedIds = new Set(sessionExercises.map(se => se.exerciseId));
        const filtered = exercises.filter(ex => !selectedIds.has(ex.id));
        if (sessionType === 'flexibility') {
            return [...filtered].sort((a, b) => {
                const aMatch = a.type === 'flexibility' ? 0 : 1;
                const bMatch = b.type === 'flexibility' ? 0 : 1;
                return aMatch - bMatch;
            });
        }
        return filtered;
    }, [exercises, sessionExercises, sessionType]);

    const activeTemplates = useMemo(
        () => sortTemplates(templates).filter(
            tpl => !tpl.isArchived && (tpl.sessionType ?? 'strength') === sessionType
        ),
        [templates, sessionType]
    );

    const cardioExercises = useMemo(() => {
        return exercises
            .filter(ex => ex.type === 'cardio')
            .sort((a, b) => Number(Boolean(b.popular)) - Number(Boolean(a.popular)) || a.name.localeCompare(b.name));
    }, [exercises]);

    const selectedTemplate = useMemo(
        () => templates.find(tpl => tpl.id === selectedTemplateId) ?? null,
        [templates, selectedTemplateId]
    );

    // Identify today's scheduled template from the user's Active Program (if any)
    const scheduledProgramInfo = useMemo(() => {
        if (!activeProgram || activeProgram.days.length === 0) return null;
        const idx = Math.min(
            Math.max(activeProgram.currentDayIndex ?? 0, 0),
            activeProgram.days.length - 1
        );
        const day = activeProgram.days[idx];
        if (!day.templateId) return null;
        const tpl = templates.find(item => item.id === day.templateId);
        if (!tpl) return null;
        return {
            programName: activeProgram.name,
            dayNumber: day.dayNumber,
            dayNote: day.note,
            template: tpl,
        };
    }, [activeProgram, templates]);

    const exerciseBlocks = useMemo<SupersetGroup<WorkoutExercise>[]>(
        () => groupExercisesIntoBlocks<WorkoutExercise>(sessionExercises),
        [sessionExercises]
    );

    const setProgress = useMemo(() => {
        let total = 0;
        let done = 0;
        for (const se of sessionExercises) {
            total += se.sets.length;
            for (const s of se.sets) {
                if (s.completed) done += 1;
            }
        }
        return { total, done };
    }, [sessionExercises]);

    const getTemplatePreview = (tpl: TrainingTemplate): string => {
        const names = tpl.exercises
            .slice(0, 4)
            .map(te => exerciseMap[te.exerciseId]?.name)
            .filter(Boolean);
        const suffix = tpl.exercises.length > 4 ? ` +${String(tpl.exercises.length - 4)}` : '';
        return names.length > 0
            ? `${names.join(' · ')}${suffix}`
            : t('journal.exercisesCount', { count: tpl.exercises.length });
    };

    const handleCancelWorkout = () => {
        try {
            localStorage.removeItem(DRAFT_KEY);
            window.dispatchEvent(new Event('draft-updated'));
        } catch {
            // Ignore storage error
        }
        void navigate(isEditing ? `/journal/${id ?? ''}` : '/journal');
    };

    const handleRequestTemplateSwitch = (nextTemplateId: string) => {
        if (nextTemplateId === selectedTemplateId) {
            setIsTemplatePickerOpen(false);
            return;
        }
        if (sessionExercises.length > 0) {
            setPendingTemplateId(nextTemplateId);
            return;
        }
        handleTemplateChange(nextTemplateId);
        setIsTemplatePickerOpen(false);
    };

    const handleConfirmTemplateSwitch = () => {
        if (pendingTemplateId === null) return;
        handleTemplateChange(pendingTemplateId);
        setPendingTemplateId(null);
        setIsTemplatePickerOpen(false);
    };

    const selectableSessionTypes = useMemo<SessionType[]>(
        () => (AVAILABLE_SESSION_TYPES.includes(sessionType)
            ? AVAILABLE_SESSION_TYPES
            : [...AVAILABLE_SESSION_TYPES, sessionType]),
        [sessionType]
    );

    if (loading || (exercisesLoading && exercises.length === 0) || profileLoading) {
        return <PageLoader />;
    }

    // =========================================================================
    // STAGE 1: Focused Setup (Date, Time, Workout Type & Template Picker)
    // =========================================================================
    if (!isSetupComplete) {
        const otherTemplates = scheduledProgramInfo
            ? activeTemplates.filter(tpl => tpl.id !== scheduledProgramInfo.template.id)
            : activeTemplates;

        return (
            <Container maxWidth="md">
                <PageHeader
                    title={t('journal.newWorkout')}
                    onBack={handleCancelWorkout}
                />

                <Paper sx={{ p: { xs: 2, sm: 3.5 } }}>
                    <Typography variant="h6" sx={{ mb: 2 }}>
                        {t('journal.setupStepTitle')}
                    </Typography>

                    {/* 1. Date, Time & Workout Type Row */}
                    <Grid container spacing={2} sx={{ mb: 3 }}>
                        <Grid size={{ xs: 6, sm: 4 }}>
                            <TextField
                                id="workout-setup-date"
                                label={t('journal.date')}
                                type="date"
                                fullWidth
                                size="small"
                                value={date}
                                onChange={(e) => { setDate(e.target.value); }}
                                required
                                slotProps={{ inputLabel: { shrink: true } }}
                            />
                        </Grid>
                        <Grid size={{ xs: 6, sm: 4 }}>
                            <TextField
                                id="workout-setup-time"
                                label={t('journal.time')}
                                type="time"
                                fullWidth
                                size="small"
                                value={time}
                                onChange={(e) => { setTime(e.target.value); }}
                                slotProps={{ inputLabel: { shrink: true } }}
                            />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 4 }}>
                            <TextField
                                id="workout-setup-type"
                                select
                                label={t('journal.workoutType')}
                                fullWidth
                                size="small"
                                value={sessionType}
                                onChange={(e) => { setSessionType(e.target.value as SessionType); }}
                            >
                                {selectableSessionTypes.map((type) => (
                                    <MenuItem key={type} value={type}>
                                        {t(`exerciseTypes.${type}`, { defaultValue: type })}
                                    </MenuItem>
                                ))}
                            </TextField>
                        </Grid>
                    </Grid>

                    <Divider sx={{ mb: 2.5 }} />

                    {/* 2. Type-Specific Setup Section */}
                    {sessionType === 'cardio' ? (
                        <Stack spacing={2}>
                            <Typography variant="subtitle2" color="text.secondary">
                                {t('journal.chooseCardioActivity')}
                            </Typography>
                            {cardioExercises.length > 0 && (
                                <Autocomplete
                                    size="small"
                                    options={cardioExercises}
                                    value={null}
                                    getOptionLabel={(option) => option.name}
                                    onChange={(_, selected) => {
                                        if (!selected) return;
                                        handleCompleteSetup('', {
                                            cardioActivity: selected.name_url ?? selected.id,
                                            cardioExerciseId: selected.id,
                                            title: selected.name,
                                        });
                                    }}
                                    renderInput={(params) => (
                                        <TextField
                                            {...params}
                                            id="cardio-setup-search"
                                            label={t('journal.searchExercises')}
                                        />
                                    )}
                                />
                            )}
                            <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
                                <List disablePadding>
                                    {CARDIO_ACTIVITY_KEYS.map((activityKey, idx) => {
                                        const label = t(`journal.cardioActivities.${activityKey}`);
                                        const mappedExerciseId = CARDIO_PRESET_EXERCISE_MAP[activityKey];
                                        const resolvedExerciseId = mappedExerciseId && exerciseMap[mappedExerciseId]
                                            ? mappedExerciseId
                                            : '';
                                        return (
                                            <ListItem
                                                key={activityKey}
                                                disablePadding
                                                divider={idx < CARDIO_ACTIVITY_KEYS.length - 1}
                                            >
                                                <ListItemButton
                                                    onClick={() => {
                                                        handleCompleteSetup('', {
                                                            cardioActivity: activityKey,
                                                            cardioExerciseId: resolvedExerciseId,
                                                            title: activityKey === 'custom' ? '' : label,
                                                        });
                                                    }}
                                                    sx={{ py: 1.5, px: 2 }}
                                                >
                                                    <ListItemIcon sx={{ minWidth: 38 }}>
                                                        {getCardioActivityIcon(activityKey)}
                                                    </ListItemIcon>
                                                    <ListItemText
                                                        primary={
                                                            <Typography variant="body1" sx={{ fontWeight: 500 }}>
                                                                {label}
                                                            </Typography>
                                                        }
                                                    />
                                                    <ChevronRightIcon color="action" />
                                                </ListItemButton>
                                            </ListItem>
                                        );
                                    })}
                                </List>
                            </Paper>
                        </Stack>
                    ) : sessionType === 'other' ? (
                        <Stack spacing={2}>
                            <Typography variant="subtitle2" color="text.secondary">
                                {t('journal.otherSetupPrompt')}
                            </Typography>
                            <TextField
                                id="workout-setup-title"
                                label={t('journal.activityTitle')}
                                placeholder={t('journal.activityTitlePlaceholder')}
                                fullWidth
                                size="small"
                                value={title}
                                onChange={(e) => { setTitle(e.target.value); }}
                                slotProps={{ htmlInput: { maxLength: 100 } }}
                            />
                            <Box>
                                <Button
                                    variant="contained"
                                    color="primary"
                                    startIcon={<PlayArrowIcon />}
                                    onClick={() => { handleCompleteSetup('', { title }); }}
                                >
                                    {t('journal.startSession')}
                                </Button>
                            </Box>
                        </Stack>
                    ) : (
                        <>
                            {/* Strength or Mobility: Choose Template or Freestyle */}
                            <Stack
                                direction="row"
                                sx={{
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    flexWrap: 'wrap',
                                    gap: 1,
                                    mb: 1.5,
                                }}
                            >
                                <Typography variant="subtitle2" color="text.secondary">
                                    {sessionType === 'flexibility'
                                        ? t('journal.mobilityPrompt')
                                        : t('journal.chooseTemplatePrompt')}
                                </Typography>
                                <Tooltip title={t('journal.autoFillTooltip')} arrow>
                                    <FormControlLabel
                                        control={
                                            <Switch
                                                size="small"
                                                checked={autoFillFromLast}
                                                onChange={(e) => { setAutoFillFromLast(e.target.checked); }}
                                                color="primary"
                                            />
                                        }
                                        label={
                                            <Typography variant="caption" color="text.secondary">
                                                {t('journal.autoFillLast')}
                                            </Typography>
                                        }
                                        sx={{ mr: 0 }}
                                    />
                                </Tooltip>
                            </Stack>

                            <Stack spacing={1.5}>
                                {/* Highlighted Today's Active Program Workout (Strength only) */}
                                {sessionType === 'strength' && scheduledProgramInfo && (
                                    <Paper
                                        variant="outlined"
                                        sx={{
                                            borderColor: (theme) => alpha(theme.palette.primary.main, 0.5),
                                            bgcolor: (theme) => alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.12 : 0.05),
                                            overflow: 'hidden',
                                        }}
                                    >
                                        <ListItemButton
                                            onClick={() => { handleCompleteSetup(scheduledProgramInfo.template.id); }}
                                            sx={{ py: 1.75, px: 2 }}
                                        >
                                            <ListItemIcon sx={{ minWidth: 38 }}>
                                                <FitnessCenterIcon color="primary" />
                                            </ListItemIcon>
                                            <ListItemText
                                                primary={
                                                    <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', mb: 0.25 }}>
                                                        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                                                            {scheduledProgramInfo.template.name}
                                                        </Typography>
                                                        <Chip
                                                            size="small"
                                                            color="primary"
                                                            label={`${t('journal.todaysProgramWorkout')} · ${t('programs.day')} ${String(scheduledProgramInfo.dayNumber)}`}
                                                        />
                                                    </Stack>
                                                }
                                                secondary={
                                                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                                        {t('journal.exercisesCount', { count: scheduledProgramInfo.template.exercises.length })}
                                                        {' · '}
                                                        {getTemplatePreview(scheduledProgramInfo.template)}
                                                    </Typography>
                                                }
                                            />
                                            <ChevronRightIcon color="primary" />
                                        </ListItemButton>
                                    </Paper>
                                )}

                                {/* Empty / Freestyle Workout Card */}
                                <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
                                    <ListItemButton
                                        onClick={() => { handleCompleteSetup(''); }}
                                        sx={{ py: 1.5, px: 2 }}
                                    >
                                        <ListItemIcon sx={{ minWidth: 38 }}>
                                            {sessionType === 'flexibility' ? (
                                                <SelfImprovementIcon color="primary" />
                                            ) : (
                                                <AddCircleOutlineIcon color="primary" />
                                            )}
                                        </ListItemIcon>
                                        <ListItemText
                                            primary={
                                                <Typography variant="subtitle1">
                                                    {t('journal.freestyleWorkout')}
                                                </Typography>
                                            }
                                            secondary={t('journal.freestyleWorkoutDesc')}
                                        />
                                        <ChevronRightIcon color="action" />
                                    </ListItemButton>
                                </Paper>

                                {/* User's Saved Templates List */}
                                {otherTemplates.length > 0 && (
                                    <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
                                        <List disablePadding>
                                            {otherTemplates.map((tpl, idx) => (
                                                <ListItem key={tpl.id} disablePadding divider={idx < otherTemplates.length - 1}>
                                                    <ListItemButton
                                                        onClick={() => { handleCompleteSetup(tpl.id); }}
                                                        sx={{ py: 1.5, px: 2 }}
                                                    >
                                                        <ListItemIcon sx={{ minWidth: 38 }}>
                                                            {tpl.isFavorite ? (
                                                                <StarIcon color="warning" fontSize="small" />
                                                            ) : (
                                                                <DescriptionIcon color="action" fontSize="small" />
                                                            )}
                                                        </ListItemIcon>
                                                        <ListItemText
                                                            primary={
                                                                <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                                                                    <Typography variant="body1" sx={{ fontWeight: 500 }}>
                                                                        {tpl.name}
                                                                    </Typography>
                                                                    <Typography variant="caption" color="text.secondary">
                                                                        ({t('journal.exercisesCount', { count: tpl.exercises.length })})
                                                                    </Typography>
                                                                </Stack>
                                                            }
                                                            secondary={
                                                                <Typography
                                                                    variant="caption"
                                                                    color="text.secondary"
                                                                    sx={{
                                                                        display: 'block',
                                                                        overflow: 'hidden',
                                                                        textOverflow: 'ellipsis',
                                                                        whiteSpace: 'nowrap',
                                                                    }}
                                                                >
                                                                    {getTemplatePreview(tpl)}
                                                                </Typography>
                                                            }
                                                        />
                                                        <ChevronRightIcon color="action" />
                                                    </ListItemButton>
                                                </ListItem>
                                            ))}
                                        </List>
                                    </Paper>
                                )}

                                {sessionType === 'strength' && templates.length === 0 && (
                                    <Box sx={{ textAlign: 'center', pt: 1 }}>
                                        <Button
                                            component={RouterLink}
                                            to="/routines/library"
                                            size="small"
                                            color="primary"
                                        >
                                            {t('programs.browseLibrary', { defaultValue: 'Browse Program Library' })}
                                        </Button>
                                    </Box>
                                )}
                            </Stack>
                        </>
                    )}
                </Paper>
            </Container>
        );
    }

    // =========================================================================
    // STAGE 2: Active Workout Logging (Type-Aware UI)
    // =========================================================================
    const isExerciseBased = sessionType === 'strength' || sessionType === 'flexibility';
    const stage2HeaderTitle = isEditing
        ? t('journal.editWorkout')
        : (title.trim() ? title.trim() : (selectedTemplate?.name ?? t('journal.newWorkout')));

    const sessionDetailsSummaryParts: string[] = [];
    if (length !== '') {
        sessionDetailsSummaryParts.push(`${String(length)} ${t('common.unitMin')}`);
    } else if (!isEditing && showTimer && elapsedMinutes > 0) {
        sessionDetailsSummaryParts.push(`~${String(elapsedMinutes)} ${t('common.unitMin')}`);
    }
    if (maxPulse !== '') {
        sessionDetailsSummaryParts.push(`${String(maxPulse)} ${t('journal.bpm')}`);
    }
    if (localComment.trim()) {
        sessionDetailsSummaryParts.push(t('journal.notes'));
    }

    return (
        <Container
            maxWidth="lg"
            sx={{
                // Extra bottom space on mobile so the sticky workout bar never covers the bottom accordion
                pb: { xs: 9, md: 0 },
            }}
        >
            <PageHeader
                title={stage2HeaderTitle}
                onBack={() => { void navigate(isEditing ? `/journal/${id ?? ''}` : '/journal'); }}
            />

            {error && <Alert severity="error" sx={{ mb: 2.5 }}>{error}</Alert>}
            {autoSaveState.error && <Alert severity="warning" sx={{ mb: 2.5 }}>{autoSaveState.error}</Alert>}

            <form id="active-workout-form" onSubmit={(e) => { void handleSubmit(e); }}>
                <Stack spacing={2.5}>
                    {/* 1. Compact Editable Setup Bar */}
                    <Paper variant="subtle" sx={{ p: { xs: 1.5, sm: 2 } }}>
                        <Grid container spacing={1.5} sx={{ alignItems: 'center' }}>
                            <Grid size={{ xs: 6, sm: 4, md: isExerciseBased ? 2.5 : 4 }}>
                                <TextField
                                    id="workout-date"
                                    label={t('journal.date')}
                                    type="date"
                                    fullWidth
                                    size="small"
                                    value={date}
                                    onChange={(e) => { setDate(e.target.value); }}
                                    required
                                    slotProps={{ inputLabel: { shrink: true } }}
                                />
                            </Grid>
                            <Grid size={{ xs: 6, sm: 4, md: isExerciseBased ? 2 : 4 }}>
                                <TextField
                                    id="workout-time"
                                    label={t('journal.time')}
                                    type="time"
                                    fullWidth
                                    size="small"
                                    value={time}
                                    onChange={(e) => { setTime(e.target.value); }}
                                    slotProps={{ inputLabel: { shrink: true } }}
                                />
                            </Grid>
                            <Grid size={{ xs: 12, sm: 4, md: isExerciseBased ? 2.5 : 4 }}>
                                <TextField
                                    id="workout-type"
                                    select
                                    label={t('journal.workoutType')}
                                    fullWidth
                                    size="small"
                                    value={sessionType}
                                    onChange={(e) => { setSessionType(e.target.value as SessionType); }}
                                >
                                    {selectableSessionTypes.map((type) => (
                                        <MenuItem key={type} value={type}>
                                            {t(`exerciseTypes.${type}`, { defaultValue: type })}
                                        </MenuItem>
                                    ))}
                                </TextField>
                            </Grid>
                            {isExerciseBased && (
                                <Grid size={{ xs: 12, md: 5 }}>
                                    <Stack
                                        direction="row"
                                        spacing={1}
                                        sx={{
                                            alignItems: 'center',
                                            justifyContent: { xs: 'space-between', md: 'flex-end' },
                                            flexWrap: 'wrap',
                                        }}
                                    >
                                        <Button
                                            size="small"
                                            variant="outlined"
                                            color="primary"
                                            startIcon={<SwapHorizIcon fontSize="small" />}
                                            onClick={() => {
                                                setPendingTemplateId(null);
                                                setIsTemplatePickerOpen(true);
                                            }}
                                            sx={{ maxWidth: '100%' }}
                                        >
                                            <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                {selectedTemplate ? selectedTemplate.name : t('journal.freestyleWorkout')}
                                            </Box>
                                        </Button>

                                        <Tooltip title={t('journal.autoFillTooltip')} arrow>
                                            <FormControlLabel
                                                control={
                                                    <Switch
                                                        id="workout-autofill"
                                                        size="small"
                                                        checked={autoFillFromLast}
                                                        onChange={(e) => { setAutoFillFromLast(e.target.checked); }}
                                                        color="primary"
                                                    />
                                                }
                                                label={
                                                    <Typography variant="caption" color="text.secondary">
                                                        {t('journal.autoFillLast')}
                                                    </Typography>
                                                }
                                                sx={{ mr: 0 }}
                                            />
                                        </Tooltip>
                                    </Stack>
                                </Grid>
                            )}
                        </Grid>
                    </Paper>

                    {/* 2. Type-Specific Main Body */}
                    {sessionType === 'cardio' ? (
                        <CardioWorkoutSection
                            title={title}
                            onTitleChange={setTitle}
                            cardioExercises={cardioExercises}
                            cardioExerciseId={cardioExerciseId}
                            onCardioExerciseChange={(ex) => {
                                setCardioExerciseId(ex?.id ?? '');
                                if (ex && !title.trim()) {
                                    setTitle(ex.name);
                                }
                            }}
                            length={length}
                            onLengthChange={setLength}
                            distanceKm={distanceKm}
                            onDistanceKmChange={setDistanceKm}
                            avgPulse={avgPulse}
                            onAvgPulseChange={setAvgPulse}
                            maxPulse={maxPulse}
                            onMaxPulseChange={setMaxPulse}
                            elevationM={elevationM}
                            onElevationMChange={setElevationM}
                            calories={calories}
                            onCaloriesChange={setCalories}
                            intensity={intensity}
                            onIntensityChange={setIntensity}
                            localComment={localComment}
                            onLocalCommentChange={setLocalComment}
                            isEditing={isEditing}
                            showTimer={showTimer}
                            elapsedMinutes={elapsedMinutes}
                        />
                    ) : sessionType === 'other' ? (
                        <OtherWorkoutSection
                            title={title}
                            onTitleChange={setTitle}
                            length={length}
                            onLengthChange={setLength}
                            distanceKm={distanceKm}
                            onDistanceKmChange={setDistanceKm}
                            avgPulse={avgPulse}
                            onAvgPulseChange={setAvgPulse}
                            maxPulse={maxPulse}
                            onMaxPulseChange={setMaxPulse}
                            elevationM={elevationM}
                            onElevationMChange={setElevationM}
                            calories={calories}
                            onCaloriesChange={setCalories}
                            intensity={intensity}
                            onIntensityChange={setIntensity}
                            customMetrics={customMetrics}
                            onAddCustomMetric={handleAddCustomMetric}
                            onUpdateCustomMetric={handleUpdateCustomMetric}
                            onRemoveCustomMetric={handleRemoveCustomMetric}
                            localComment={localComment}
                            onLocalCommentChange={setLocalComment}
                            isEditing={isEditing}
                            showTimer={showTimer}
                            elapsedMinutes={elapsedMinutes}
                        />
                    ) : (
                        <>
                            {/* Strength & Mobility: Exercises & Sets */}
                            <Paper sx={{ p: { xs: 1.5, sm: 3 } }}>
                        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                            <Typography variant="h6">
                                {t('journal.exercisesAndSets')}
                            </Typography>
                            {setProgress.total > 0 && (
                                <Chip
                                    size="small"
                                    icon={<CheckCircleOutlineIcon fontSize="small" />}
                                    color={setProgress.done === setProgress.total ? 'success' : 'default'}
                                    variant={setProgress.done > 0 ? 'filled' : 'outlined'}
                                    label={t('journal.setsCompleted', { done: setProgress.done, total: setProgress.total })}
                                />
                            )}
                        </Stack>

                        {exerciseBlocks.map((block: SupersetGroup<WorkoutExercise>, blockIdx: number) => {
                            if (block.isSuperset) {
                                return (
                                    <Paper
                                        key={`superset-${block.supersetId ?? String(blockIdx)}`}
                                        variant="outlined"
                                        sx={{
                                            p: { xs: 1.5, sm: 2 },
                                            mb: { xs: 2, sm: 2.5 },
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
                                                {block.note && editingSupersetId !== block.supersetId && (
                                                    <Typography
                                                        variant="body2"
                                                        sx={{ color: 'text.secondary', fontStyle: 'italic', cursor: 'pointer' }}
                                                        onClick={() => {
                                                            setEditingSupersetId(block.supersetId ?? null);
                                                            setTempSupersetNote(block.note ?? '');
                                                        }}
                                                    >
                                                        &ldquo;{block.note}&rdquo;
                                                    </Typography>
                                                )}
                                            </Stack>
                                            <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                                                <Tooltip title={block.note ? t('supersets.editNote') : t('supersets.addNote')}>
                                                    <IconButton
                                                        size="small"
                                                        onClick={() => {
                                                            setEditingSupersetId(block.supersetId ?? null);
                                                            setTempSupersetNote(block.note ?? '');
                                                        }}
                                                    >
                                                        <NoteAddIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                                <Tooltip title={t('supersets.unlink')}>
                                                    <IconButton
                                                        size="small"
                                                        onClick={() => {
                                                            if (block.supersetId) {
                                                                handleUnlinkEntireSuperset(block.supersetId);
                                                            }
                                                        }}
                                                    >
                                                        <LinkOffIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                            </Stack>
                                        </Box>

                                        {editingSupersetId === block.supersetId && (
                                            <Box sx={{ mb: 2, display: 'flex', gap: 1 }}>
                                                <TextField
                                                    size="small"
                                                    fullWidth
                                                    placeholder={t('supersets.notePlaceholder')}
                                                    value={tempSupersetNote}
                                                    onChange={(e) => { setTempSupersetNote(e.target.value); }}
                                                />
                                                <Button
                                                    size="small"
                                                    variant="contained"
                                                    onClick={() => {
                                                        if (block.supersetId) {
                                                            handleUpdateSupersetNote(block.supersetId, tempSupersetNote);
                                                        }
                                                        setEditingSupersetId(null);
                                                    }}
                                                >
                                                    {t('common.save')}
                                                </Button>
                                                <Button
                                                    size="small"
                                                    onClick={() => { setEditingSupersetId(null); }}
                                                >
                                                    {t('common.cancel')}
                                                </Button>
                                            </Box>
                                        )}

                                        {block.items.map(({ item: se, originalIndex, tag }) => {
                                            const exercise = exerciseMap[se.exerciseId];
                                            return (
                                                <WorkoutExerciseItem
                                                    key={se.exerciseId}
                                                    sessionExercise={se}
                                                    exercise={exercise}
                                                    sessionType={sessionType}
                                                    onRemoveExercise={handleRemoveExercise}
                                                    onAddSet={handleAddSet}
                                                    onUpdateSet={handleUpdateSet}
                                                    onRemoveSet={handleRemoveSet}
                                                    onUpdateExerciseNote={handleUpdateExerciseNote}
                                                    onMoveUp={() => { handleMoveExercise(originalIndex, 'up'); }}
                                                    onMoveDown={() => { handleMoveExercise(originalIndex, 'down'); }}
                                                    isFirst={originalIndex === 0}
                                                    isLast={originalIndex === sessionExercises.length - 1}
                                                    previousExercise={previousExercisesMap[se.exerciseId]}
                                                    supersetTag={tag}
                                                    isInsideSuperset={true}
                                                    onUnlinkSuperset={() => { handleUnlinkSuperset(originalIndex); }}
                                                />
                                            );
                                        })}
                                    </Paper>
                                );
                            }

                            const { item: se, originalIndex } = block.items[0];
                            const exercise = exerciseMap[se.exerciseId];
                            return (
                                <WorkoutExerciseItem
                                    key={se.exerciseId}
                                    sessionExercise={se}
                                    exercise={exercise}
                                    sessionType={sessionType}
                                    onRemoveExercise={handleRemoveExercise}
                                    onAddSet={handleAddSet}
                                    onUpdateSet={handleUpdateSet}
                                    onRemoveSet={handleRemoveSet}
                                    onUpdateExerciseNote={handleUpdateExerciseNote}
                                    onMoveUp={() => { handleMoveExercise(originalIndex, 'up'); }}
                                    onMoveDown={() => { handleMoveExercise(originalIndex, 'down'); }}
                                    isFirst={originalIndex === 0}
                                    isLast={originalIndex === sessionExercises.length - 1}
                                    previousExercise={previousExercisesMap[se.exerciseId]}
                                    isInsideSuperset={false}
                                    onLinkWithNext={isSupersetsEnabled && originalIndex < sessionExercises.length - 1 ? () => { handleLinkWithNext(originalIndex); } : undefined}
                                />
                            );
                        })}

                        <Box sx={{ mt: sessionExercises.length > 0 ? 1.5 : 0 }}>
                            <Autocomplete
                                key={sessionExercises.length}
                                size="small"
                                options={availableExercises}
                                getOptionLabel={(option) => option.name}
                                onChange={(_, newValue) => { handleAddExercise(newValue); }}
                                renderInput={(params) => (
                                    <TextField
                                        {...params}
                                        id="add-exercise-autocomplete"
                                        label={t('journal.addExercise')}
                                        placeholder={t('journal.searchExercises')}
                                    />
                                )}
                                value={null}
                                sx={{ width: '100%', maxWidth: { sm: 420 } }}
                            />
                        </Box>
                    </Paper>

                    {/* 3. Collapsible Session Details at the Bottom */}
                    <Accordion
                        expanded={detailsExpanded}
                        onChange={(_, expanded) => { setDetailsExpanded(expanded); }}
                        sx={{ '&.Mui-expanded': { margin: 0 } }}
                    >
                        <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={{ px: { xs: 2, sm: 3 } }}>
                            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                                <TuneIcon color="primary" fontSize="small" />
                                <Box>
                                    <Typography variant="subtitle2">
                                        {t('journal.sessionDetails')}
                                    </Typography>
                                    <Typography variant="caption" color="text.secondary">
                                        {sessionDetailsSummaryParts.length > 0
                                            ? sessionDetailsSummaryParts.join(' · ')
                                            : t('journal.sessionDetailsHint')}
                                    </Typography>
                                </Box>
                            </Stack>
                        </AccordionSummary>
                        <AccordionDetails sx={{ px: { xs: 2, sm: 3 }, pb: 3, pt: 0.5 }}>
                            <Grid container spacing={2}>
                                <Grid size={{ xs: 12, sm: 6 }}>
                                    <TextField
                                        id="workout-length"
                                        label={t('journal.durationMin')}
                                        type="number"
                                        fullWidth
                                        size="small"
                                        value={length}
                                        placeholder={!isEditing && showTimer ? String(elapsedMinutes) : undefined}
                                        helperText={!isEditing && showTimer ? t('journal.durationOverwriteHint') : undefined}
                                        onChange={(e) => { setLength(e.target.value === '' ? '' : Number(e.target.value)); }}
                                        slotProps={{ htmlInput: { inputMode: 'numeric', min: 0 }, inputLabel: { shrink: true } }}
                                    />
                                </Grid>
                                <Grid size={{ xs: 12, sm: 6 }}>
                                    <TextField
                                        id="workout-pulse"
                                        label={t('journal.maxPulse')}
                                        type="number"
                                        fullWidth
                                        size="small"
                                        value={maxPulse}
                                        onChange={(e) => { setMaxPulse(e.target.value === '' ? '' : Number(e.target.value)); }}
                                        slotProps={{ htmlInput: { inputMode: 'numeric', min: 0 } }}
                                    />
                                </Grid>
                                <Grid size={{ xs: 12 }}>
                                    <TextField
                                        id="workout-notes"
                                        label={t('journal.notes')}
                                        fullWidth
                                        multiline
                                        rows={2}
                                        size="small"
                                        value={localComment}
                                        onChange={(e) => { setLocalComment(e.target.value); }}
                                        placeholder={t('journal.notesPlaceholder')}
                                        slotProps={{ htmlInput: { maxLength: 1000 } }}
                                    />
                                </Grid>
                            </Grid>
                        </AccordionDetails>
                    </Accordion>
                        </>
                    )}

                    {/* 4A. Desktop Action Bar (md+) */}
                    <Box
                        sx={{
                            display: { xs: 'none', md: 'flex' },
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            pt: 0.5,
                        }}
                    >
                        <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
                            {!isEditing && showTimer && (
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                                    <AccessTimeIcon fontSize="small" color="primary" />
                                    <Typography variant="body2" sx={{ fontWeight: 500, color: 'primary.main' }}>
                                        {elapsedMinutes} {t('common.unitMin')}
                                    </Typography>
                                </Box>
                            )}
                        </Stack>

                        <Stack direction="row" spacing={1.5}>
                            <Button variant="outlined" color="inherit" onClick={handleCancelWorkout}>
                                {t('common.cancel')}
                            </Button>
                            <Button
                                type="submit"
                                variant="contained"
                                color="primary"
                                disabled={submitting}
                                sx={{ minWidth: 160 }}
                            >
                                {submitting ? t('common.saving') : (isEditing ? t('journal.updateWorkout') : t('journal.finishWorkout'))}
                            </Button>
                        </Stack>
                    </Box>
                </Stack>
            </form>

            {/* 4B. Sticky Mobile Workout Bar (< md), docked cleanly above MobileNavigation */}
            <Paper
                elevation={0}
                sx={{
                    display: { xs: 'flex', md: 'none' },
                    position: 'fixed',
                    left: 0,
                    right: 0,
                    bottom: 'calc(60px + env(safe-area-inset-bottom, 0px))',
                    zIndex: 1040,
                    px: 2,
                    py: 1.25,
                    borderRadius: 0,
                    border: 'none',
                    borderTop: 1,
                    borderColor: 'divider',
                    bgcolor: (theme) => alpha(theme.palette.background.paper, 0.94),
                    backdropFilter: 'blur(12px)',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1.5,
                }}
            >
                <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', minWidth: 0 }}>
                    {!isEditing && showTimer && (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                            <AccessTimeIcon fontSize="small" color="primary" />
                            <Typography variant="body2" sx={{ fontWeight: 500, color: 'primary.main', whiteSpace: 'nowrap' }}>
                                {elapsedMinutes} {t('common.unitMin')}
                            </Typography>
                        </Box>
                    )}
                    {isExerciseBased && setProgress.total > 0 && (
                        <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
                            {t('journal.setsCompleted', { done: setProgress.done, total: setProgress.total })}
                        </Typography>
                    )}
                </Stack>

                <Stack direction="row" spacing={1} sx={{ flexShrink: 0 }}>
                    <Button
                        size="small"
                        variant="outlined"
                        color="inherit"
                        onClick={handleCancelWorkout}
                    >
                        {t('common.cancel')}
                    </Button>
                    <Button
                        size="small"
                        type="submit"
                        form="active-workout-form"
                        variant="contained"
                        color="primary"
                        disabled={submitting}
                    >
                        {submitting ? t('common.saving') : (isEditing ? t('journal.updateWorkout') : t('journal.finishWorkout'))}
                    </Button>
                </Stack>
            </Paper>

            {/* Template Switcher Dialog (accessible from Stage 2 "Change" button) */}
            <Dialog
                open={isTemplatePickerOpen}
                onClose={() => {
                    setPendingTemplateId(null);
                    setIsTemplatePickerOpen(false);
                }}
                maxWidth="sm"
                fullWidth
            >
                <DialogTitle>
                    {pendingTemplateId !== null
                        ? t('journal.changeTemplateConfirmTitle')
                        : t('journal.useTemplate')}
                </DialogTitle>
                <DialogContent dividers sx={{ p: pendingTemplateId !== null ? undefined : 0 }}>
                    {pendingTemplateId !== null ? (
                        <Typography variant="body2" color="text.secondary">
                            {t('journal.changeTemplateConfirmDesc')}
                        </Typography>
                    ) : (
                        <List disablePadding>
                            <ListItem disablePadding divider={activeTemplates.length > 0}>
                                <ListItemButton
                                    selected={selectedTemplateId === ''}
                                    onClick={() => { handleRequestTemplateSwitch(''); }}
                                    sx={{ py: 1.5, px: 2.5 }}
                                >
                                    <ListItemIcon sx={{ minWidth: 36 }}>
                                        <AddCircleOutlineIcon color="primary" fontSize="small" />
                                    </ListItemIcon>
                                    <ListItemText
                                        primary={t('journal.freestyleWorkout')}
                                        secondary={t('journal.freestyleWorkoutDesc')}
                                    />
                                </ListItemButton>
                            </ListItem>
                            {activeTemplates.map((tpl, idx) => (
                                <ListItem key={tpl.id} disablePadding divider={idx < activeTemplates.length - 1}>
                                    <ListItemButton
                                        selected={selectedTemplateId === tpl.id}
                                        onClick={() => { handleRequestTemplateSwitch(tpl.id); }}
                                        sx={{ py: 1.5, px: 2.5 }}
                                    >
                                        <ListItemIcon sx={{ minWidth: 36 }}>
                                            {tpl.isFavorite ? (
                                                <StarIcon color="warning" fontSize="small" />
                                            ) : (
                                                <DescriptionIcon color="action" fontSize="small" />
                                            )}
                                        </ListItemIcon>
                                        <ListItemText
                                            primary={tpl.name}
                                            secondary={getTemplatePreview(tpl)}
                                        />
                                    </ListItemButton>
                                </ListItem>
                            ))}
                        </List>
                    )}
                </DialogContent>
                <DialogActions>
                    {pendingTemplateId !== null ? (
                        <>
                            <Button onClick={() => { setPendingTemplateId(null); }} color="inherit">
                                {t('common.cancel')}
                            </Button>
                            <Button onClick={handleConfirmTemplateSwitch} variant="contained" color="primary">
                                {t('journal.changeSetup')}
                            </Button>
                        </>
                    ) : (
                        <Button onClick={() => { setIsTemplatePickerOpen(false); }} color="inherit">
                            {t('common.close')}
                        </Button>
                    )}
                </DialogActions>
            </Dialog>
        </Container>
    );
};

export default WorkoutForm;
