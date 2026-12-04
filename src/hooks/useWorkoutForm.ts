import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useExercises } from '../context/ExercisesContext';
import { useWorkouts } from '../context/WorkoutsContext';
import { useUserProfile } from '../context/UserProfileContext';
import { createWorkout, updateWorkout, getWorkoutById } from '../services/db';
import type { Workout, Exercise, SessionType, WorkoutExercise, ExerciseSet, TemplateExercise } from '../types';
import { getDefaultDateTime } from '../utils/format';
import { linkWithNext, unlinkFromSuperset, unlinkEntireSuperset, updateSupersetNote } from '../utils/supersetUtils';

export interface WorkoutFormDraft {
    date: string;
    time: string;
    length: number | '';
    sessionType: SessionType;
    maxPulse: number | '';
    comment: string;
    exercises: WorkoutExercise[];
    startTime?: number | null;
    autoFillFromLast?: boolean;
    templateId?: string;
    isSetupComplete?: boolean;
}

export const getWorkoutDraftKey = (userId?: string | null, workoutId?: string) => {
    if (userId) {
        return `workout_draft_${userId}_${workoutId ?? 'new'}`;
    }
    return `workout_draft_${workoutId ?? 'new'}`;
};

const mapTemplateExercisesToWorkout = (
    templateExercises?: TemplateExercise[],
    autoFill?: boolean,
    previousMap?: Record<string, WorkoutExercise | undefined>
): WorkoutExercise[] => {
    if (!templateExercises) return [];
    return templateExercises.map(te => {
        const prevEx = autoFill && previousMap ? previousMap[te.exerciseId] : undefined;
        const rawSets = te.sets && te.sets.length > 0 ? te.sets : (prevEx?.sets.length ? [{ id: 'init' }] : []);

        return {
            exerciseId: te.exerciseId,
            note: te.note,
            supersetId: te.supersetId,
            supersetNote: te.supersetNote,
            sets: rawSets.map((s, idx) => {
                const fallbackPrevSet = prevEx?.sets[idx] ?? (prevEx?.sets.length ? prevEx.sets[prevEx.sets.length - 1] : undefined);
                return {
                    id: crypto.randomUUID(),
                    weight: s.weight ?? (autoFill ? fallbackPrevSet?.weight : undefined),
                    reps: s.reps ?? (autoFill ? fallbackPrevSet?.reps : undefined),
                    rpe: s.rpe ?? (autoFill ? fallbackPrevSet?.rpe : undefined),
                    rir: s.rir ?? (autoFill ? fallbackPrevSet?.rir : undefined),
                    notes: s.notes ?? '',
                    completed: false,
                };
            })
        };
    });
};

export const useWorkoutForm = (id?: string) => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const queryTemplateId = searchParams.get('templateId') ?? '';
    const { currentUser } = useAuth();
    const { exercises, loading: exercisesLoading } = useExercises();
    const { entries, templates, activeProgram, advanceActiveDay, loading: sessionsLoading } = useWorkouts();
    const { profile, loading: profileLoading } = useUserProfile();
    const isEditing = Boolean(id);
    const showTimer = profile?.settings?.showTimer ?? true;

    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');

    // Form state
    const { date: initialDate, time: initialTime } = useMemo(() => getDefaultDateTime(), []);
    const [date, setDate] = useState(initialDate);
    const [time, setTime] = useState(initialTime);
    const [length, setLength] = useState<number | ''>('');
    const [sessionType, setSessionType] = useState<SessionType>('strength');
    const [comment, setComment] = useState('');
    const [localComment, setLocalComment] = useState('');
    const [maxPulse, setMaxPulse] = useState<number | ''>('');
    const [sessionExercises, setWorkoutExercises] = useState<WorkoutExercise[]>([]);
    const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
    const [isSetupComplete, setIsSetupComplete] = useState<boolean>(Boolean(id) || Boolean(queryTemplateId));
    const [autoSaveState, setAutoSaveState] = useState<{
        isSaving: boolean;
        lastSaved: Date | null;
        error: string;
    }>({
        isSaving: false,
        lastSaved: null,
        error: ''
    });
    const [startTime, setStartTime] = useState<number | null>(null);
    const [elapsedMinutes, setElapsedMinutes] = useState<number>(0);
    const [autoFillFromLast, setAutoFillFromLast] = useState(false);
    const lastSavedDataRef = useRef<string>('');
    const DRAFT_KEY = useMemo(() => getWorkoutDraftKey(currentUser?.uid, id), [currentUser?.uid, id]);

    // Precomputed map of each exercise's most recent performance prior to `date` + `time`.
    const previousExercisesMap = useMemo<Record<string, WorkoutExercise | undefined>>(() => {
        if (sessionsLoading || !entries.length) return {};

        const map: Record<string, WorkoutExercise> = {};
        const currentKey = `${date}T${time || '00:00'}`;

        const sorted = [...entries].sort((a, b) => {
            const keyA = `${a.date}T${a.time ?? '00:00'}`;
            const keyB = `${b.date}T${b.time ?? '00:00'}`;
            return keyB.localeCompare(keyA);
        });

        for (const workout of sorted) {
            if (workout.id === id) continue;
            const workoutKey = `${workout.date}T${workout.time ?? '00:00'}`;
            if (workoutKey >= currentKey) continue;

            for (const ex of workout.exercises) {
                if (!(ex.exerciseId in map)) {
                    map[ex.exerciseId] = ex;
                }
            }
        }

        return map;
    }, [entries, sessionsLoading, date, time, id]);

    // Load initial data and drafts
    useEffect(() => {
        if (!currentUser || sessionsLoading || profileLoading || !loading) return;

        let cancelled = false;

        const initForm = async () => {
            let baseData: WorkoutFormDraft | null = null;
            const defaultAutoFill = Boolean(profile?.settings?.autoFillSets);

            if (isEditing && id) {
                let entry = entries.find(e => e.id === id) ?? null;
                if (!entry) {
                    try {
                        entry = await getWorkoutById(currentUser.uid, id);
                    } catch {
                        entry = null;
                    }
                }
                if (cancelled) return;

                if (entry) {
                    baseData = {
                        date: entry.date,
                        time: entry.time ?? '',
                        length: entry.length ?? '',
                        sessionType: entry.sessionType ?? 'strength',
                        maxPulse: entry.maxPulse ?? '',
                        comment: entry.comment,
                        exercises: entry.exercises,
                        templateId: entry.templateId ?? '',
                        isSetupComplete: true,
                    };
                } else {
                    setError('Workout not found');
                    setLoading(false);
                    return;
                }
            }

            // Load UID-scoped draft from local storage
            const savedDraft = localStorage.getItem(DRAFT_KEY);
            if (savedDraft) {
                try {
                    const draft = JSON.parse(savedDraft) as WorkoutFormDraft;
                    const draftHasProgress =
                        Boolean(draft.isSetupComplete) ||
                        draft.exercises.length > 0 ||
                        Boolean(draft.templateId) ||
                        Boolean(draft.comment.trim());

                    // If user arrived with an explicit ?templateId=... and existing draft has no exercises, prefer ?templateId
                    const preferQueryTemplate =
                        !isEditing &&
                        Boolean(queryTemplateId) &&
                        draft.exercises.length === 0 &&
                        draft.templateId !== queryTemplateId;

                    if (!preferQueryTemplate && (isEditing || draftHasProgress)) {
                        baseData = baseData
                            ? { ...baseData, ...draft, isSetupComplete: true }
                            : { ...draft, isSetupComplete: true };
                    }
                } catch {
                    // Ignore malformed draft
                }
            }

            if (baseData) {
                setDate(baseData.date);
                setTime(baseData.time);
                setLength(baseData.length);
                setSessionType(baseData.sessionType);
                setMaxPulse(baseData.maxPulse);
                setComment(baseData.comment);
                setLocalComment(baseData.comment);
                setWorkoutExercises(baseData.exercises);
                if (baseData.templateId !== undefined) {
                    setSelectedTemplateId(baseData.templateId);
                }
                if (baseData.startTime) setStartTime(baseData.startTime);
                setAutoFillFromLast(baseData.autoFillFromLast ?? defaultAutoFill);
                setIsSetupComplete(true);

                lastSavedDataRef.current = JSON.stringify(baseData);
            } else if (!isEditing) {
                const { date: d, time: t } = getDefaultDateTime();
                setDate(d);
                setTime(t);
                setAutoFillFromLast(defaultAutoFill);

                if (queryTemplateId) {
                    // Skip straight to Stage 2 when arriving with ?templateId=...
                    const now = Date.now();
                    const queryTemplate = templates.find(tpl => tpl.id === queryTemplateId) ?? null;
                    const initialExercises = mapTemplateExercisesToWorkout(
                        queryTemplate?.exercises,
                        defaultAutoFill,
                        previousExercisesMap
                    );

                    setStartTime(now);
                    setSelectedTemplateId(queryTemplateId);
                    setWorkoutExercises(initialExercises);
                    setIsSetupComplete(true);

                    const initialStartedDraft: WorkoutFormDraft = {
                        date: d,
                        time: t,
                        length: '',
                        sessionType: 'strength',
                        maxPulse: '',
                        comment: '',
                        exercises: initialExercises,
                        startTime: now,
                        autoFillFromLast: defaultAutoFill,
                        templateId: queryTemplateId,
                        isSetupComplete: true,
                    };
                    lastSavedDataRef.current = JSON.stringify(initialStartedDraft);
                } else {
                    // Stage 1: wait for user to confirm Date/Time and select a template or Freestyle
                    setStartTime(null);
                    setSelectedTemplateId('');
                    setWorkoutExercises([]);
                    setIsSetupComplete(false);
                }
            }

            setLoading(false);
        };

        void initForm();

        return () => {
            cancelled = true;
        };
    }, [currentUser, id, isEditing, entries, sessionsLoading, loading, DRAFT_KEY, profileLoading, profile, queryTemplateId, templates, previousExercisesMap]);

    // Timer effect (runs once workout setup is completed)
    useEffect(() => {
        if (!startTime || isEditing || !showTimer || !isSetupComplete) return;

        const updateTimer = () => {
            const mins = Math.floor((Date.now() - startTime) / 60000);
            setElapsedMinutes(mins);
        };

        updateTimer();
        const interval = setInterval(updateTimer, 30000);
        return () => { clearInterval(interval); };
    }, [startTime, isEditing, showTimer, isSetupComplete]);

    // Debounced local persistence (Auto-save only once Stage 1 setup is complete)
    useEffect(() => {
        if (!currentUser || loading || submitting || !isSetupComplete) return;

        const entryData: WorkoutFormDraft = {
            date,
            time,
            length,
            sessionType,
            maxPulse,
            comment: comment.trim(),
            exercises: sessionExercises,
            startTime,
            autoFillFromLast,
            templateId: selectedTemplateId || undefined,
            isSetupComplete: true,
        };

        const dataStr = JSON.stringify(entryData);
        if (dataStr === lastSavedDataRef.current) return;

        const timer = setTimeout(() => {
            try {
                localStorage.setItem(DRAFT_KEY, dataStr);
                window.dispatchEvent(new Event('draft-updated'));
                lastSavedDataRef.current = dataStr;
                setAutoSaveState({ isSaving: false, lastSaved: new Date(), error: '' });
            } catch {
                setAutoSaveState(prev => ({ ...prev, isSaving: false, error: 'Local save failed' }));
            }
        }, 1000);
        return () => { clearTimeout(timer); };
    }, [currentUser, loading, submitting, isSetupComplete, date, time, length, sessionType, maxPulse, comment, sessionExercises, DRAFT_KEY, startTime, autoFillFromLast, selectedTemplateId]);

    // Comment debouncing
    useEffect(() => {
        const timer = setTimeout(() => {
            if (localComment !== comment) {
                setComment(localComment);
            }
        }, 500);
        return () => { clearTimeout(timer); };
    }, [localComment, comment]);

    const applyTemplateSelection = useCallback((templateId: string) => {
        setSelectedTemplateId(templateId);
        if (!templateId) {
            setWorkoutExercises([]);
        } else {
            const template = templates.find(t => t.id === templateId);
            setWorkoutExercises(
                mapTemplateExercisesToWorkout(template?.exercises, autoFillFromLast, previousExercisesMap)
            );
        }
    }, [templates, autoFillFromLast, previousExercisesMap]);

    // Called from Stage 1 when user picks a template card or "Empty / Freestyle Workout"
    const handleCompleteSetup = useCallback((templateId: string) => {
        setStartTime(prev => prev ?? Date.now());
        applyTemplateSelection(templateId);
        setIsSetupComplete(true);
    }, [applyTemplateSelection]);

    // Called from Stage 2 when user switches template (or switches to Freestyle)
    const handleTemplateChange = useCallback((templateId: string) => {
        applyTemplateSelection(templateId);
    }, [applyTemplateSelection]);

    const handleAddExercise = useCallback((exercise: Exercise | null) => {
        if (!exercise) return;
        setWorkoutExercises(prev => {
            if (prev.some(se => se.exerciseId === exercise.id)) return prev;

            let initialSets: ExerciseSet[] = [{ id: crypto.randomUUID(), completed: false }];
            if (autoFillFromLast) {
                const prevEx = previousExercisesMap[exercise.id];
                if (prevEx && prevEx.sets.length > 0) {
                    initialSets = [{
                        id: crypto.randomUUID(),
                        weight: prevEx.sets[0].weight,
                        reps: prevEx.sets[0].reps,
                        rpe: prevEx.sets[0].rpe,
                        rir: prevEx.sets[0].rir,
                        completed: false,
                    }];
                }
            }

            return [...prev, {
                exerciseId: exercise.id,
                sets: initialSets
            }];
        });
    }, [autoFillFromLast, previousExercisesMap]);

    const handleRemoveExercise = useCallback((exerciseId: string) => {
        setWorkoutExercises(prev => {
            const idx = prev.findIndex(se => se.exerciseId === exerciseId);
            if (idx === -1) return prev;
            const unlinked = unlinkFromSuperset(prev, idx);
            return unlinked.filter(se => se.exerciseId !== exerciseId);
        });
    }, []);

    const handleAddSet = useCallback((exerciseId: string) => {
        setWorkoutExercises(prev => prev.map(se => {
            if (se.exerciseId === exerciseId) {
                let newSet: ExerciseSet = { id: crypto.randomUUID(), completed: false };

                if (autoFillFromLast) {
                    const prevEx = previousExercisesMap[exerciseId];
                    if (prevEx && prevEx.sets.length > 0) {
                        const nextSetIdx = se.sets.length;
                        const prevSet = prevEx.sets[nextSetIdx] ?? prevEx.sets[prevEx.sets.length - 1];

                        newSet = {
                            ...newSet,
                            weight: prevSet.weight,
                            reps: prevSet.reps,
                            rpe: prevSet.rpe,
                            rir: prevSet.rir,
                        };
                    }
                }

                return { ...se, sets: [...se.sets, newSet] };
            }
            return se;
        }));
    }, [autoFillFromLast, previousExercisesMap]);

    const handleRemoveSet = useCallback((exerciseId: string, setId: string) => {
        setWorkoutExercises(prev => prev.map(se =>
            se.exerciseId === exerciseId
                ? { ...se, sets: se.sets.filter(s => s.id !== setId) }
                : se
        ));
    }, []);

    const handleUpdateSet = useCallback((exerciseId: string, setId: string, updates: Partial<ExerciseSet>) => {
        setWorkoutExercises(prev => prev.map(se =>
            se.exerciseId === exerciseId
                ? { ...se, sets: se.sets.map(s => s.id === setId ? { ...s, ...updates } : s) }
                : se
        ));
    }, []);

    const handleUpdateExerciseNote = useCallback((exerciseId: string, note: string) => {
        setWorkoutExercises(prev => prev.map(se =>
            se.exerciseId === exerciseId
                ? { ...se, note }
                : se
        ));
    }, []);

    const handleMoveExercise = useCallback((index: number, direction: 'up' | 'down') => {
        setWorkoutExercises(prev => {
            const newIndex = direction === 'up' ? index - 1 : index + 1;
            if (newIndex < 0 || newIndex >= prev.length) return prev;

            const result = [...prev];
            const temp = result[index];
            result[index] = result[newIndex];
            result[newIndex] = temp;
            return result;
        });
    }, []);

    const handleLinkWithNext = useCallback((index: number) => {
        setWorkoutExercises(prev => linkWithNext(prev, index));
    }, []);

    const handleUnlinkSuperset = useCallback((index: number) => {
        setWorkoutExercises(prev => unlinkFromSuperset(prev, index));
    }, []);

    const handleUnlinkEntireSuperset = useCallback((supersetId: string) => {
        setWorkoutExercises(prev => unlinkEntireSuperset(prev, supersetId));
    }, []);

    const handleUpdateSupersetNote = useCallback((supersetId: string, note: string) => {
        setWorkoutExercises(prev => updateSupersetNote(prev, supersetId, note));
    }, []);

    const handleSubmit = async (e: React.SyntheticEvent) => {
        e.preventDefault();
        if (!currentUser) return;

        try {
            setSubmitting(true);
            setError('');

            // Strip transient UI-only `completed` field so Firestore documents remain schema-pure
            const filteredExercises: WorkoutExercise[] = sessionExercises.map(se => ({
                ...se,
                sets: se.sets
                    .filter(s =>
                        s.weight !== undefined ||
                        s.reps !== undefined ||
                        s.rpe !== undefined ||
                        s.rir !== undefined ||
                        Boolean(s.notes && s.notes.trim() !== '')
                    )
                    .map(({ completed: _completed, ...persistedSet }) => persistedSet)
            }));

            // Ensure latest localComment is saved even if user submits before the 500ms comment debounce fires
            const finalComment = localComment.trim();

            const resolvedLength = length !== ''
                ? length
                : (isEditing || !showTimer ? undefined : elapsedMinutes);
            const resolvedMaxPulse = maxPulse !== '' ? maxPulse : undefined;

            const entryData: Omit<Workout, 'id' | 'userId'> = {
                date,
                time: time || undefined,
                length: resolvedLength,
                sessionType,
                maxPulse: resolvedMaxPulse,
                comment: finalComment,
                exerciseIds: filteredExercises.map(se => se.exerciseId),
                exercises: filteredExercises,
                templateId: selectedTemplateId || undefined
            };

            let finalId = id;
            if (isEditing && id) {
                await updateWorkout(currentUser.uid, id, entryData);
            } else {
                finalId = await createWorkout(currentUser.uid, entryData);
                if (activeProgram && activeProgram.days.length > 0) {
                    const currentDay = activeProgram.days[activeProgram.currentDayIndex ?? 0];
                    if (selectedTemplateId && currentDay.templateId === selectedTemplateId) {
                        try {
                            await advanceActiveDay();
                        } catch (advErr) {
                            console.warn('Failed to auto-advance active program', advErr);
                        }
                    }
                }
            }

            try {
                localStorage.removeItem(DRAFT_KEY);
                window.dispatchEvent(new Event('draft-updated'));
            } catch {
                // Silently ignore storage cleanup errors
            }
            void navigate(`/journal/${finalId ?? ''}`);
        } catch (_err) {
            setError(`Failed to save workout: ${_err instanceof Error ? _err.message : String(_err)}`);
        } finally {
            setSubmitting(false);
        }
    };

    return {
        date, setDate,
        time, setTime,
        length, setLength,
        sessionType, setSessionType,
        localComment, setLocalComment,
        maxPulse, setMaxPulse,
        sessionExercises,
        selectedTemplateId,
        isSetupComplete,
        autoFillFromLast, setAutoFillFromLast,
        autoSaveState,
        elapsedMinutes,
        error, setError,
        loading, submitting,
        exercises, templates, activeProgram,
        exercisesLoading, sessionsLoading, profileLoading,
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
    };
};
