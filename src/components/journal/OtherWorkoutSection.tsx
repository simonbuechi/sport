import { useState } from 'react';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import Grid from '@mui/material/Grid';
import TextField from '@mui/material/TextField';
import Stack from '@mui/material/Stack';
import Chip from '@mui/material/Chip';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Divider from '@mui/material/Divider';
import MenuItem from '@mui/material/MenuItem';
import Box from '@mui/material/Box';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import SpeedIcon from '@mui/icons-material/Speed';
import FavoriteBorderIcon from '@mui/icons-material/FavoriteBorder';
import LocalFireDepartmentIcon from '@mui/icons-material/LocalFireDepartment';
import TerrainIcon from '@mui/icons-material/Terrain';
import BoltIcon from '@mui/icons-material/Bolt';
import { useTranslation } from 'react-i18next';
import type { CustomWorkoutMetric } from '../../types';

interface OtherWorkoutSectionProps {
    title: string;
    onTitleChange: (value: string) => void;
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
    customMetrics: CustomWorkoutMetric[];
    onAddCustomMetric: () => void;
    onUpdateCustomMetric: (id: string, updates: Partial<Omit<CustomWorkoutMetric, 'id'>>) => void;
    onRemoveCustomMetric: (id: string) => void;
    localComment: string;
    onLocalCommentChange: (value: string) => void;
    isEditing: boolean;
    showTimer: boolean;
    elapsedMinutes: number;
}

const INTENSITY_LEVELS = [1, 2, 3, 4, 5] as const;

const OtherWorkoutSection = ({
    title,
    onTitleChange,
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
    customMetrics,
    onAddCustomMetric,
    onUpdateCustomMetric,
    onRemoveCustomMetric,
    localComment,
    onLocalCommentChange,
    isEditing,
    showTimer,
    elapsedMinutes,
}: OtherWorkoutSectionProps) => {
    const { t } = useTranslation();

    const [toggledMetrics, setToggledMetrics] = useState<{
        distance: boolean;
        heartRate: boolean;
        calories: boolean;
        elevation: boolean;
        intensity: boolean;
    }>({
        distance: false,
        heartRate: false,
        calories: false,
        elevation: false,
        intensity: false,
    });

    const showDistance = toggledMetrics.distance || distanceKm !== '';
    const showHeartRate = toggledMetrics.heartRate || avgPulse !== '' || maxPulse !== '';
    const showCalories = toggledMetrics.calories || calories !== '';
    const showElevation = toggledMetrics.elevation || elevationM !== '';
    const showIntensity = toggledMetrics.intensity || intensity !== '';

    const handleToggleMetric = (key: keyof typeof toggledMetrics) => {
        if (key === 'distance' && showDistance) {
            onDistanceKmChange('');
            setToggledMetrics(prev => ({ ...prev, distance: false }));
            return;
        }
        if (key === 'heartRate' && showHeartRate) {
            onAvgPulseChange('');
            onMaxPulseChange('');
            setToggledMetrics(prev => ({ ...prev, heartRate: false }));
            return;
        }
        if (key === 'calories' && showCalories) {
            onCaloriesChange('');
            setToggledMetrics(prev => ({ ...prev, calories: false }));
            return;
        }
        if (key === 'elevation' && showElevation) {
            onElevationMChange('');
            setToggledMetrics(prev => ({ ...prev, elevation: false }));
            return;
        }
        if (key === 'intensity' && showIntensity) {
            onIntensityChange('');
            setToggledMetrics(prev => ({ ...prev, intensity: false }));
            return;
        }
        setToggledMetrics(prev => ({ ...prev, [key]: true }));
    };

    return (
        <Stack spacing={2.5}>
            {/* Core Activity Fields + Optional Standard Metrics */}
            <Paper sx={{ p: { xs: 2, sm: 3 } }}>
                <Grid container spacing={2}>
                    <Grid size={{ xs: 12, sm: 7 }}>
                        <TextField
                            id="other-title"
                            label={t('journal.activityTitle')}
                            placeholder={t('journal.activityTitlePlaceholder')}
                            fullWidth
                            size="small"
                            value={title}
                            onChange={(e) => { onTitleChange(e.target.value); }}
                            slotProps={{ htmlInput: { maxLength: 100 } }}
                        />
                    </Grid>
                    <Grid size={{ xs: 12, sm: 5 }}>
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

                    {/* Toggleable Standard Metric Chips */}
                    <Grid size={{ xs: 12 }}>
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                            {t('journal.addMetricsHint')}
                        </Typography>
                        <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1 }}>
                            <Chip
                                size="small"
                                icon={<SpeedIcon fontSize="small" />}
                                label={t('journal.metricDistance')}
                                color={showDistance ? 'primary' : 'default'}
                                variant={showDistance ? 'filled' : 'outlined'}
                                onClick={() => { handleToggleMetric('distance'); }}
                            />
                            <Chip
                                size="small"
                                icon={<FavoriteBorderIcon fontSize="small" />}
                                label={t('journal.metricHeartRate')}
                                color={showHeartRate ? 'primary' : 'default'}
                                variant={showHeartRate ? 'filled' : 'outlined'}
                                onClick={() => { handleToggleMetric('heartRate'); }}
                            />
                            <Chip
                                size="small"
                                icon={<LocalFireDepartmentIcon fontSize="small" />}
                                label={t('journal.metricCalories')}
                                color={showCalories ? 'primary' : 'default'}
                                variant={showCalories ? 'filled' : 'outlined'}
                                onClick={() => { handleToggleMetric('calories'); }}
                            />
                            <Chip
                                size="small"
                                icon={<TerrainIcon fontSize="small" />}
                                label={t('journal.metricElevation')}
                                color={showElevation ? 'primary' : 'default'}
                                variant={showElevation ? 'filled' : 'outlined'}
                                onClick={() => { handleToggleMetric('elevation'); }}
                            />
                            <Chip
                                size="small"
                                icon={<BoltIcon fontSize="small" />}
                                label={t('journal.metricIntensity')}
                                color={showIntensity ? 'primary' : 'default'}
                                variant={showIntensity ? 'filled' : 'outlined'}
                                onClick={() => { handleToggleMetric('intensity'); }}
                            />
                        </Stack>
                    </Grid>

                    {showDistance && (
                        <Grid size={{ xs: 12, sm: 6 }}>
                            <TextField
                                id="other-distance"
                                label={t('journal.distanceKm')}
                                type="number"
                                fullWidth
                                size="small"
                                value={distanceKm}
                                onChange={(e) => { onDistanceKmChange(e.target.value === '' ? '' : Number(e.target.value)); }}
                                slotProps={{ htmlInput: { inputMode: 'decimal', step: 'any', min: 0 } }}
                            />
                        </Grid>
                    )}

                    {showHeartRate && (
                        <>
                            <Grid size={{ xs: 6, sm: 3 }}>
                                <TextField
                                    id="other-avg-pulse"
                                    label={t('journal.avgPulse')}
                                    type="number"
                                    fullWidth
                                    size="small"
                                    value={avgPulse}
                                    onChange={(e) => { onAvgPulseChange(e.target.value === '' ? '' : Number(e.target.value)); }}
                                    slotProps={{ htmlInput: { inputMode: 'numeric', min: 0 } }}
                                />
                            </Grid>
                            <Grid size={{ xs: 6, sm: 3 }}>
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
                        </>
                    )}

                    {showCalories && (
                        <Grid size={{ xs: 6, sm: 4 }}>
                            <TextField
                                id="other-calories"
                                label={t('journal.calories')}
                                type="number"
                                fullWidth
                                size="small"
                                value={calories}
                                onChange={(e) => { onCaloriesChange(e.target.value === '' ? '' : Number(e.target.value)); }}
                                slotProps={{ htmlInput: { inputMode: 'numeric', min: 0 } }}
                            />
                        </Grid>
                    )}

                    {showElevation && (
                        <Grid size={{ xs: 6, sm: 4 }}>
                            <TextField
                                id="other-elevation"
                                label={t('journal.elevationM')}
                                type="number"
                                fullWidth
                                size="small"
                                value={elevationM}
                                onChange={(e) => { onElevationMChange(e.target.value === '' ? '' : Number(e.target.value)); }}
                                slotProps={{ htmlInput: { inputMode: 'numeric', min: 0 } }}
                            />
                        </Grid>
                    )}

                    {showIntensity && (
                        <Grid size={{ xs: 12, sm: 4 }}>
                            <TextField
                                id="other-intensity"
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
                    )}
                </Grid>

                <Divider sx={{ my: 2.5 }} />

                {/* Unlimited Custom Key-Value Fields */}
                <Box>
                    <Stack
                        direction="row"
                        sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}
                    >
                        <Typography variant="subtitle1">
                            {t('journal.customMetrics')}
                        </Typography>
                        <Button
                            size="small"
                            startIcon={<AddIcon />}
                            onClick={onAddCustomMetric}
                        >
                            {t('journal.addCustomField')}
                        </Button>
                    </Stack>

                    {customMetrics.length > 0 && (
                        <Stack spacing={1.5} sx={{ mb: 2 }}>
                            {customMetrics.map((metric) => (
                                <Grid container spacing={1} key={metric.id} sx={{ alignItems: 'center' }}>
                                    <Grid size={{ xs: 12, sm: 5 }}>
                                        <TextField
                                            size="small"
                                            fullWidth
                                            label={t('journal.metricLabel')}
                                            placeholder={t('journal.metricLabelPlaceholder')}
                                            value={metric.label}
                                            onChange={(e) => { onUpdateCustomMetric(metric.id, { label: e.target.value }); }}
                                            slotProps={{ htmlInput: { maxLength: 60 } }}
                                        />
                                    </Grid>
                                    <Grid size={{ xs: 6, sm: 3.5 }}>
                                        <TextField
                                            size="small"
                                            fullWidth
                                            label={t('journal.metricValue')}
                                            placeholder={t('journal.metricValuePlaceholder')}
                                            value={metric.value}
                                            onChange={(e) => { onUpdateCustomMetric(metric.id, { value: e.target.value }); }}
                                            slotProps={{ htmlInput: { maxLength: 60 } }}
                                        />
                                    </Grid>
                                    <Grid size={{ xs: 4.5, sm: 2.5 }}>
                                        <TextField
                                            size="small"
                                            fullWidth
                                            label={t('journal.metricUnit')}
                                            placeholder={t('journal.metricUnitPlaceholder')}
                                            value={metric.unit ?? ''}
                                            onChange={(e) => { onUpdateCustomMetric(metric.id, { unit: e.target.value }); }}
                                            slotProps={{ htmlInput: { maxLength: 20 } }}
                                        />
                                    </Grid>
                                    <Grid size={{ xs: 1.5, sm: 1 }} sx={{ textAlign: 'right' }}>
                                        <IconButton
                                            size="small"
                                            color="error"
                                            aria-label={t('common.delete')}
                                            onClick={() => { onRemoveCustomMetric(metric.id); }}
                                        >
                                            <DeleteOutlinedIcon fontSize="small" />
                                        </IconButton>
                                    </Grid>
                                </Grid>
                            ))}
                        </Stack>
                    )}
                </Box>

                <Divider sx={{ my: 2 }} />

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
            </Paper>
        </Stack>
    );
};

export default OtherWorkoutSection;
