import { useState, useEffect, memo } from 'react';
import Box from '@mui/material/Box';
import TextField from '@mui/material/TextField';
import Grid from '@mui/material/Grid';
import IconButton from '@mui/material/IconButton';
import Chip from '@mui/material/Chip';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { alpha } from '@mui/material/styles';
import CloseIcon from '@mui/icons-material/Close';
import CommentIcon from '@mui/icons-material/Comment';
import CommentOutlinedIcon from '@mui/icons-material/ModeCommentOutlined';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import { useTranslation } from 'react-i18next';
import { useUserProfile } from '../../hooks/useUserProfile';
import { calculateExertionValues, getDisplayedExertion, formatExertionLabel } from '../../utils/exertionUtils';
import type { ExerciseSet, SessionType } from '../../types';

interface WorkoutSetItemProps {
    exerciseId: string;
    set: ExerciseSet;
    index: number;
    sessionType?: SessionType;
    onUpdateSet: (exerciseId: string, setId: string, updates: Partial<ExerciseSet>) => void;
    onRemoveSet: (exerciseId: string, setId: string) => void;
    onEditNotes: (setId: string) => void;
    previousSet?: ExerciseSet;
}

const WorkoutSetItem = ({
    exerciseId,
    set,
    index,
    sessionType = 'strength',
    onUpdateSet,
    onRemoveSet,
    onEditNotes,
    previousSet
}: WorkoutSetItemProps) => {
    const { t } = useTranslation();
    const { profile } = useUserProfile();
    const isMobility = sessionType === 'flexibility';
    const isExertionEnabled = !isMobility && Boolean(profile?.settings?.enableExertionTracking);
    const exertionMode = profile?.settings?.exertionMode ?? 'rpe';

    const [localWeight, setLocalWeight] = useState<string>(set.weight?.toString() ?? '');
    const [localDurationSec, setLocalDurationSec] = useState<string>(set.durationSeconds?.toString() ?? '');
    const [localReps, setLocalReps] = useState<string>(set.reps?.toString() ?? '');
    const [localExertion, setLocalExertion] = useState<string>(
        getDisplayedExertion(set, exertionMode)?.toString() ?? ''
    );

    const parseCurrentInputs = () => {
        const weightNum = localWeight === '' || Number.isNaN(Number(localWeight)) ? undefined : Number(localWeight);
        const durationSecNum = localDurationSec === '' || Number.isNaN(Number(localDurationSec)) ? undefined : Number(localDurationSec);
        const repsNum = localReps === '' || Number.isNaN(Number(localReps)) ? undefined : Number(localReps);
        const exertionNum = localExertion === '' || Number.isNaN(Number(localExertion)) ? undefined : Number(localExertion);
        return { weightNum, durationSecNum, repsNum, exertionNum };
    };

    // Sync local state to parent state with debounce
    useEffect(() => {
        const timer = setTimeout(() => {
            const weightNum = localWeight === '' || Number.isNaN(Number(localWeight)) ? undefined : Number(localWeight);
            const durationSecNum = localDurationSec === '' || Number.isNaN(Number(localDurationSec)) ? undefined : Number(localDurationSec);
            const repsNum = localReps === '' || Number.isNaN(Number(localReps)) ? undefined : Number(localReps);
            const exertionNum = localExertion === '' || Number.isNaN(Number(localExertion)) ? undefined : Number(localExertion);
            const currentDisplayed = getDisplayedExertion(set, exertionMode);

            const weightChanged = !isMobility && weightNum !== set.weight;
            const durationChanged = isMobility && durationSecNum !== set.durationSeconds;
            const repsChanged = repsNum !== set.reps;
            const exertionChanged = isExertionEnabled && exertionNum !== currentDisplayed;

            if (weightChanged || durationChanged || repsChanged || exertionChanged) {
                const updates: Partial<ExerciseSet> = {
                    reps: repsNum,
                    ...(isMobility ? { durationSeconds: durationSecNum } : { weight: weightNum }),
                };
                if (isExertionEnabled) {
                    const calculated = calculateExertionValues(exertionNum, exertionMode);
                    updates.rpe = calculated.rpe;
                    updates.rir = calculated.rir;
                }
                onUpdateSet(exerciseId, set.id, updates);
            }
        }, 400);
        return () => { clearTimeout(timer); };
    }, [localWeight, localDurationSec, localReps, localExertion, exerciseId, set, isMobility, isExertionEnabled, exertionMode, onUpdateSet]);

    const [prevSet, setPrevSet] = useState({
        weight: set.weight,
        durationSeconds: set.durationSeconds,
        reps: set.reps,
        rpe: set.rpe,
        rir: set.rir,
        mode: exertionMode
    });

    if (
        set.weight !== prevSet.weight ||
        set.durationSeconds !== prevSet.durationSeconds ||
        set.reps !== prevSet.reps ||
        set.rpe !== prevSet.rpe ||
        set.rir !== prevSet.rir ||
        exertionMode !== prevSet.mode
    ) {
        setPrevSet({
            weight: set.weight,
            durationSeconds: set.durationSeconds,
            reps: set.reps,
            rpe: set.rpe,
            rir: set.rir,
            mode: exertionMode
        });
        setLocalWeight(set.weight?.toString() ?? '');
        setLocalDurationSec(set.durationSeconds?.toString() ?? '');
        setLocalReps(set.reps?.toString() ?? '');
        const currentEx = getDisplayedExertion(set, exertionMode);
        setLocalExertion(currentEx?.toString() ?? '');
    }

    const handleToggleCompleted = () => {
        const { weightNum, durationSecNum, repsNum, exertionNum } = parseCurrentInputs();
        const updates: Partial<ExerciseSet> = {
            reps: repsNum,
            ...(isMobility ? { durationSeconds: durationSecNum } : { weight: weightNum }),
            completed: !set.completed,
        };
        if (isExertionEnabled) {
            const calculated = calculateExertionValues(exertionNum, exertionMode);
            updates.rpe = calculated.rpe;
            updates.rir = calculated.rir;
        }
        onUpdateSet(exerciseId, set.id, updates);
    };

    const handleApplyPreviousSet = () => {
        if (!previousSet) return;
        const nextWeightStr = previousSet.weight?.toString() ?? localWeight;
        const nextDurationStr = previousSet.durationSeconds?.toString() ?? localDurationSec;
        const nextRepsStr = previousSet.reps?.toString() ?? localReps;
        const prevDisplayedExertion = getDisplayedExertion(previousSet, exertionMode);
        const nextExertionStr = prevDisplayedExertion !== undefined ? String(prevDisplayedExertion) : localExertion;

        if (isMobility) {
            setLocalDurationSec(nextDurationStr);
        } else {
            setLocalWeight(nextWeightStr);
        }
        setLocalReps(nextRepsStr);
        if (isExertionEnabled) {
            setLocalExertion(nextExertionStr);
        }

        const updates: Partial<ExerciseSet> = {
            reps: previousSet.reps ?? set.reps,
            ...(isMobility
                ? { durationSeconds: previousSet.durationSeconds ?? set.durationSeconds }
                : { weight: previousSet.weight ?? set.weight }),
        };
        if (isExertionEnabled && (previousSet.rpe !== undefined || previousSet.rir !== undefined)) {
            updates.rpe = previousSet.rpe;
            updates.rir = previousSet.rir;
        }
        onUpdateSet(exerciseId, set.id, updates);
    };

    const isDone = Boolean(set.completed);

    const hasPreviousHint = Boolean(
        previousSet && (
            isMobility
                ? (previousSet.durationSeconds !== undefined || previousSet.reps !== undefined)
                : (previousSet.weight !== undefined || previousSet.reps !== undefined)
        )
    );

    const previousHintText = previousSet
        ? [
            t('journal.lastSession'),
            isMobility
                ? (previousSet.durationSeconds !== undefined ? `${String(previousSet.durationSeconds)}${t('journal.unitSec')}` : '')
                : (previousSet.weight !== undefined ? `${String(previousSet.weight)}${t('common.unitKg')}` : ''),
            (isMobility ? previousSet.durationSeconds !== undefined : previousSet.weight !== undefined) && previousSet.reps !== undefined ? '×' : '',
            previousSet.reps !== undefined ? `${String(previousSet.reps)} ${t('journal.reps')}` : '',
            isExertionEnabled && formatExertionLabel(previousSet, exertionMode)
                ? `(${formatExertionLabel(previousSet, exertionMode)})`
                : '',
        ].filter(Boolean).join(' ')
        : '';

    return (
        <Box
            sx={{
                mb: 1,
                px: { xs: 0.75, sm: 1 },
                py: 0.5,
                borderRadius: 1.5,
                bgcolor: (theme) =>
                    isDone
                        ? alpha(theme.palette.success.main, theme.palette.mode === 'dark' ? 0.12 : 0.08)
                        : 'transparent',
                transition: 'background-color 0.18s ease',
            }}
        >
            <Grid container spacing={1} sx={{ alignItems: 'center', flexWrap: 'nowrap' }}>
                <Grid size="auto" sx={{ minWidth: { xs: 18, sm: 22 } }}>
                    <Typography
                        variant="body2"
                        sx={{ color: isDone ? 'success.main' : 'text.secondary' }}
                    >
                        {index + 1}
                    </Typography>
                </Grid>
                <Grid size={isExertionEnabled ? 3 : 4}>
                    {isMobility ? (
                        <TextField
                            id={`duration-${set.id}`}
                            variant="standard"
                            label={index === 0 ? t('journal.holdSec') : ''}
                            placeholder={t('journal.unitSec')}
                            type="number"
                            slotProps={{ htmlInput: { inputMode: 'numeric', min: 0 } }}
                            size="small"
                            fullWidth
                            value={localDurationSec}
                            onChange={(e) => { setLocalDurationSec(e.target.value); }}
                            sx={{
                                '& .MuiInputLabel-root': { display: index === 0 ? 'block' : 'none' },
                                '& .MuiInputBase-input': { px: { xs: 0.5, sm: 1 } }
                            }}
                        />
                    ) : (
                        <TextField
                            id={`weight-${set.id}`}
                            variant="standard"
                            label={index === 0 ? t('journal.weight') : ''}
                            placeholder={t('common.unitKg')}
                            type="number"
                            slotProps={{ htmlInput: { inputMode: 'decimal', step: 'any', min: 0 } }}
                            size="small"
                            fullWidth
                            value={localWeight}
                            onChange={(e) => { setLocalWeight(e.target.value); }}
                            sx={{
                                '& .MuiInputLabel-root': { display: index === 0 ? 'block' : 'none' },
                                '& .MuiInputBase-input': { px: { xs: 0.5, sm: 1 } }
                            }}
                        />
                    )}
                </Grid>
                <Grid size={isExertionEnabled ? 3 : 4}>
                    <TextField
                        id={`reps-${set.id}`}
                        variant="standard"
                        label={index === 0 ? t('journal.reps') : ''}
                        placeholder={t('journal.reps')}
                        type="number"
                        slotProps={{ htmlInput: { inputMode: 'numeric', min: 0 } }}
                        size="small"
                        fullWidth
                        value={localReps}
                        onChange={(e) => { setLocalReps(e.target.value); }}
                        sx={{
                            '& .MuiInputLabel-root': { display: index === 0 ? 'block' : 'none' },
                            '& .MuiInputBase-input': { px: { xs: 0.5, sm: 1 } }
                        }}
                    />
                </Grid>
                {isExertionEnabled && (
                    <Grid size={2.5}>
                        <TextField
                            id={`exertion-${set.id}`}
                            variant="standard"
                            label={index === 0 ? (exertionMode === 'rpe' ? t('exertion.labelRpe') : t('exertion.labelRir')) : ''}
                            placeholder={exertionMode === 'rpe' ? t('exertion.labelRpe') : t('exertion.labelRir')}
                            type="number"
                            slotProps={{ htmlInput: { inputMode: 'decimal', step: 0.5, min: 0, max: 10 } }}
                            size="small"
                            fullWidth
                            value={localExertion}
                            onChange={(e) => { setLocalExertion(e.target.value); }}
                            sx={{
                                '& .MuiInputLabel-root': { display: index === 0 ? 'block' : 'none' },
                                '& .MuiInputBase-input': { px: { xs: 0.5, sm: 1 } }
                            }}
                        />
                    </Grid>
                )}
                <Grid size="auto" sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0.25, sm: 0.5 }, ml: 'auto' }}>
                    <Tooltip title={t('journal.markSetDone')} arrow>
                        <IconButton
                            size="small"
                            onClick={handleToggleCompleted}
                            color={isDone ? 'success' : 'default'}
                            aria-label={t('journal.markSetDone')}
                            sx={{ p: { xs: 0.5, sm: 0.75 } }}
                        >
                            {isDone ? (
                                <CheckCircleIcon fontSize="small" />
                            ) : (
                                <CheckCircleOutlineIcon fontSize="small" sx={{ opacity: 0.55 }} />
                            )}
                        </IconButton>
                    </Tooltip>
                    <Tooltip title={t('journal.addNotes')} arrow>
                        <IconButton
                            size="small"
                            onClick={() => { onEditNotes(set.id); }}
                            color={set.notes ? 'primary' : 'default'}
                            sx={{ p: { xs: 0.5, sm: 0.75 } }}
                        >
                            {set.notes ? <CommentIcon fontSize="small" /> : <CommentOutlinedIcon fontSize="small" />}
                        </IconButton>
                    </Tooltip>
                    <Tooltip title={t('journal.removeSet')} arrow>
                        <IconButton
                            size="small"
                            onClick={() => { onRemoveSet(exerciseId, set.id); }}
                            color="error"
                            sx={{ p: { xs: 0.5, sm: 0.75 } }}
                        >
                            <CloseIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>
                </Grid>
            </Grid>

            {hasPreviousHint && (
                <Box sx={{ ml: { xs: 2.5, sm: 3.5 }, mt: 0.5 }}>
                    <Tooltip title={t('journal.applyLastSession')} arrow>
                        <Chip
                            size="small"
                            variant="outlined"
                            icon={<ContentCopyIcon sx={{ fontSize: '11px !important' }} />}
                            label={previousHintText}
                            onClick={handleApplyPreviousSet}
                            sx={{
                                height: 20,
                                fontSize: '0.7rem',
                                color: 'text.secondary',
                                borderColor: 'divider',
                                bgcolor: 'transparent',
                                cursor: 'pointer',
                                '& .MuiChip-label': { px: 0.75 },
                                '& .MuiChip-icon': { ml: 0.5, color: 'text.secondary' },
                                '&:hover': {
                                    borderColor: 'primary.main',
                                    color: 'primary.main',
                                    '& .MuiChip-icon': { color: 'primary.main' },
                                },
                            }}
                        />
                    </Tooltip>
                </Box>
            )}
        </Box>
    );
};

export default memo(WorkoutSetItem);
