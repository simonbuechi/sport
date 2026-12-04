import { useCallback, useSyncExternalStore } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import Fab from '@mui/material/Fab';
import Tooltip from '@mui/material/Tooltip';
import Box from '@mui/material/Box';
import DirectionsRunIcon from '@mui/icons-material/DirectionsRun';
import SelfImprovementIcon from '@mui/icons-material/SelfImprovement';
import FitnessCenterIcon from '@mui/icons-material/FitnessCenter';
import benchpressAnim from '../../assets/animation-benchpress.png';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { getWorkoutDraftKey } from '../../hooks/useWorkoutForm';
import type { SessionType } from '../../types';

interface DraftData {
    exercises?: unknown[];
    comment?: string;
    isSetupComplete?: boolean;
    sessionType?: SessionType;
}

const subscribeDraftUpdates = (callback: () => void) => {
    window.addEventListener('storage', callback);
    window.addEventListener('draft-updated', callback);
    return () => {
        window.removeEventListener('storage', callback);
        window.removeEventListener('draft-updated', callback);
    };
};

const WorkoutDraftFab = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { t } = useTranslation();
    const { currentUser } = useAuth();

    // Return serialized string ("key|sessionType") so useSyncExternalStore snapshot is referentially stable
    const getSnapshot = useCallback((): string | null => {
        if (!currentUser) return null;
        try {
            const userKey = getWorkoutDraftKey(currentUser.uid, 'new');
            const draftStr = localStorage.getItem(userKey);
            if (draftStr) {
                const draft = JSON.parse(draftStr) as DraftData;
                const hasExercises = (draft.exercises?.length ?? 0) > 0;
                const hasComment = (draft.comment?.trim() ?? '') !== '';
                if (hasExercises || hasComment || Boolean(draft.isSetupComplete)) {
                    return `${userKey}|${draft.sessionType ?? 'strength'}`;
                }
            }
        } catch (e) {
            console.error('Error parsing workout draft', e);
        }
        return null;
    }, [currentUser]);

    const draftSnapshot = useSyncExternalStore(subscribeDraftUpdates, getSnapshot);

    // Don't show if we are on the workout form already
    const isWorkoutForm = location.pathname === '/journal/new' ||
        (location.pathname.startsWith('/journal/') && location.pathname.endsWith('/edit'));

    if (!draftSnapshot || isWorkoutForm) return null;

    const draftType = (draftSnapshot.split('|')[1] as SessionType | undefined) ?? 'strength';

    const handleClick = () => {
        void navigate('/journal/new');
    };

    const renderIcon = () => {
        if (draftType === 'cardio') {
            return <DirectionsRunIcon sx={{ color: 'common.white', fontSize: { xs: 24, md: 28 } }} />;
        }
        if (draftType === 'flexibility') {
            return <SelfImprovementIcon sx={{ color: 'common.white', fontSize: { xs: 24, md: 28 } }} />;
        }
        if (draftType === 'other') {
            return <FitnessCenterIcon sx={{ color: 'common.white', fontSize: { xs: 22, md: 26 } }} />;
        }
        return (
            <Box
                component="img"
                src={benchpressAnim}
                alt="Active workout draft"
                sx={{
                    width: '70%',
                    height: '70%',
                    objectFit: 'contain',
                    filter: 'invert(1)'
                }}
            />
        );
    };

    return (
        <Tooltip title={t('journal.resumeDraft')} placement="left" arrow>
            <Fab
                color="primary"
                aria-label={t('journal.resumeDraft')}
                onClick={handleClick}
                sx={{
                    position: 'fixed',
                    bottom: { xs: 'calc(72px + env(safe-area-inset-bottom, 0px))', md: 24 },
                    right: { xs: 16, md: 24 },
                    width: { xs: 48, md: 56 },
                    height: { xs: 48, md: 56 },
                    zIndex: 1100,
                    background: (theme) => `linear-gradient(45deg, ${theme.palette.primary.main} 0%, ${theme.palette.secondary.main} 100%)`,
                    transition: 'all 0.3s ease-in-out',
                    padding: 0,
                    overflow: 'hidden',
                    '&:hover': {
                        transform: 'scale(1.1)',
                        boxShadow: 6,
                    },
                }}
            >
                <Box
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: '100%',
                        height: '100%'
                    }}
                >
                    {renderIcon()}
                </Box>
            </Fab>
        </Tooltip>
    );
};

export default WorkoutDraftFab;
