import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import Grid from '@mui/material/Grid';
import TextField from '@mui/material/TextField';
import Stack from '@mui/material/Stack';
import Chip from '@mui/material/Chip';
import MenuItem from '@mui/material/MenuItem';
import Autocomplete from '@mui/material/Autocomplete';
import SpeedIcon from '@mui/icons-material/Speed';
import { useTranslation } from 'react-i18next';
import { formatPacePerKm, formatSpeedKmh } from '../../utils/cardioUtils';
import type { Exercise } from '../../types';

interface CardioWorkoutSectionProps {
    title: string;
    onTitleChange: (value: string) => void;
    cardioExercises: Exercise[];
    cardioExerciseId: string;
    onCardioExerciseChange: (exercise: Exercise | null) => void;
    length: number | '';
    onLengthChange: (value: number | '') => void;
    distanceKm: number | '';
    onDistanceKmChange: (value: number | '') => void;
    avgPulse: number | '';
    onAvgPulseChange: (value: number | '') => void;
    maxPulse: number | '';
    onMaxPulseChange: (value: number | '') => void;
    elevationM: number | '';
    onElevationMChange: (value: number | '') => void;
    calories: number | '';
    onCaloriesChange: (value: number | '') => void;
    intensity: number | '';
    onIntensityChange: (value: number | '') => void;
    localComment: string;
    onLocalCommentChange: (value: string) => void;
    isEditing: boolean;
    showTimer: boolean;
    elapsedMinutes: number;
}

const INTENSITY_LEVELS = [1, 2, 3, 4, 5] as const;

const CardioWorkoutSection = ({
    title,
    onTitleChange,
    cardioExercises,
    cardioExerciseId,
    onCardioExerciseChange,
    length,
    onLengthChange,
    distanceKm,
    onDistanceKmChange,
    avgPulse,
    onAvgPulseChange,
    maxPulse,
    onMaxPulseChange,
    elevationM,
    onElevationMChange,
    calories,
    onCaloriesChange,
    intensity,
    onIntensityChange,
    localComment,
    onLocalCommentChange,
    isEditing,
    showTimer,
    elapsedMinutes,
}: CardioWorkoutSectionProps) => {
    const { t } = useTranslation();

    const effectiveDuration = length !== '' ? length : (!isEditing && showTimer && elapsedMinutes > 0 ? elapsedMinutes : undefined);
    const numericDistance = distanceKm !== '' ? distanceKm : undefined;
    const paceLabel = formatPacePerKm(effectiveDuration, numericDistance);
    const speedLabel = formatSpeedKmh(effectiveDuration, numericDistance);
    const selectedCardioExercise = cardioExercises.find(ex => ex.id === cardioExerciseId) ?? null;

    return (
        <Paper sx={{ p: { xs: 2, sm: 3 } }}>
            <Stack
                direction="row"
                sx={{
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 1,
                    mb: 2,
                }}
            >
                <Typography variant="h6">
                    {t('journal.cardioMetrics')}
                </Typography>

                {(paceLabel ?? speedLabel) && (
                    <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
                        {paceLabel && (
                            <Chip
                                size="small"
                                color="primary"
                                variant="outlined"
                                icon={<SpeedIcon fontSize="small" />}
                                label={`${t('journal.avgPace')}: ${paceLabel}`}
                            />
                        )}
                        {speedLabel && (
                            <Chip
                                size="small"
                                variant="outlined"
                                label={`${t('journal.avgSpeed')}: ${speedLabel}`}
                            />
                        )}
                    </Stack>
                )}
            </Stack>

            <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: cardioExercises.length > 0 ? 6 : 12 }}>
                    <TextField
                        id="cardio-title"
                        label={t('journal.activityTitle')}
                        placeholder={t('journal.activityTitlePlaceholder')}
                        fullWidth
                        size="small"
                        value={title}
                        onChange={(e) => { onTitleChange(e.target.value); }}
                        slotProps={{ htmlInput: { maxLength: 100 } }}
                    />
                </Grid>

                {cardioExercises.length > 0 && (
                    <Grid size={{ xs: 12, sm: 6 }}>
                        <Autocomplete
                            size="small"
                            options={cardioExercises}
                            value={selectedCardioExercise}
                            getOptionLabel={(option) => option.name}
                            onChange={(_, newValue) => { onCardioExerciseChange(newValue); }}
                            renderInput={(params) => (
                                <TextField
                                    {...params}
                                    id="cardio-exercise-link"
                                    label={t('journal.linkedCardioExercise', { defaultValue: 'Cardio Exercise' })}
                                    placeholder={t('journal.searchExercises')}
                                />
                            )}
                        />
                    </Grid>
                )}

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
                        onChange={(e) => { onLengthChange(e.target.value === '' ? '' : Number(e.target.value)); }}
                        slotProps={{ htmlInput: { inputMode: 'numeric', min: 0 }, inputLabel: { shrink: true } }}
                    />
                </Grid>

                <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                        id="cardio-distance"
                        label={t('journal.distanceKm')}
                        type="number"
                        fullWidth
                        size="small"
                        value={distanceKm}
                        onChange={(e) => { onDistanceKmChange(e.target.value === '' ? '' : Number(e.target.value)); }}
                        slotProps={{ htmlInput: { inputMode: 'decimal', step: 'any', min: 0 } }}
                    />
                </Grid>

                <Grid size={{ xs: 6, sm: 4 }}>
                    <TextField
                        id="cardio-avg-pulse"
                        label={t('journal.avgPulse')}
                        type="number"
                        fullWidth
                        size="small"
                        value={avgPulse}
                        onChange={(e) => { onAvgPulseChange(e.target.value === '' ? '' : Number(e.target.value)); }}
                        slotProps={{ htmlInput: { inputMode: 'numeric', min: 0 } }}
                    />
                </Grid>

                <Grid size={{ xs: 6, sm: 4 }}>
                    <TextField
                        id="workout-pulse"
                        label={t('journal.maxPulse')}
                        type="number"
                        fullWidth
                        size="small"
                        value={maxPulse}
                        onChange={(e) => { onMaxPulseChange(e.target.value === '' ? '' : Number(e.target.value)); }}
                        slotProps={{ htmlInput: { inputMode: 'numeric', min: 0 } }}
                    />
                </Grid>

                <Grid size={{ xs: 12, sm: 4 }}>
                    <TextField
                        id="cardio-intensity"
                        select
                        label={t('journal.intensityLevel')}
                        fullWidth
                        size="small"
                        value={intensity}
                        onChange={(e) => { onIntensityChange(e.target.value === '' ? '' : Number(e.target.value)); }}
                    >
                        <MenuItem value="">—</MenuItem>
                        {INTENSITY_LEVELS.map((lvl) => (
                            <MenuItem key={lvl} value={lvl}>
                                {lvl} / 5
                            </MenuItem>
                        ))}
                    </TextField>
                </Grid>

                <Grid size={{ xs: 6 }}>
                    <TextField
                        id="cardio-elevation"
                        label={t('journal.elevationM')}
                        type="number"
                        fullWidth
                        size="small"
                        value={elevationM}
                        onChange={(e) => { onElevationMChange(e.target.value === '' ? '' : Number(e.target.value)); }}
                        slotProps={{ htmlInput: { inputMode: 'numeric', min: 0 } }}
                    />
                </Grid>

                <Grid size={{ xs: 6 }}>
                    <TextField
                        id="cardio-calories"
                        label={t('journal.calories')}
                        type="number"
                        fullWidth
                        size="small"
                        value={calories}
                        onChange={(e) => { onCaloriesChange(e.target.value === '' ? '' : Number(e.target.value)); }}
                        slotProps={{ htmlInput: { inputMode: 'numeric', min: 0 } }}
                    />
                </Grid>

                <Grid size={{ xs: 12 }}>
                    <TextField
                        id="workout-notes"
                        label={t('journal.notes')}
                        fullWidth
                        multiline
                        rows={3}
                        size="small"
                        value={localComment}
                        onChange={(e) => { onLocalCommentChange(e.target.value); }}
                        placeholder={t('journal.notesPlaceholder')}
                        slotProps={{ htmlInput: { maxLength: 1000 } }}
                    />
                </Grid>
            </Grid>
        </Paper>
    );
};

export default CardioWorkoutSection;
