import React, { useCallback, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getLessonById } from '../../data/practiceLessons';
import { usePracticeValidator } from '../../hooks/usePracticeValidator';
import { usePracticeStore } from '../../store/usePracticeStore';
import { useAppStore } from '../../store/useAppStore';
import { useTaskModeStore } from '../../store/useTaskModeStore';
import {
  registerReportExportContextProvider,
  registerReportExportListener,
} from '../../utils/reportExport';
import { isRouteAllowedForLesson } from '../../utils/practiceValidator';
import { PracticeModeBar } from './PracticeModeBar';
import { LessonCatalogModal } from './LessonCatalogModal';
import { LessonDrawer } from './LessonDrawer';
import { SpotlightOverlay } from './SpotlightOverlay';
import { TaskModeDrawer } from '../task-mode/TaskModeDrawer';

interface PracticeModeProviderProps {
  children: React.ReactNode;
}

export const PracticeModeProvider: React.FC<PracticeModeProviderProps> = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const startLessonStore = usePracticeStore((s) => s.startLesson);
  const resumeLessonStore = usePracticeStore((s) => s.resumeLesson);

  usePracticeValidator();

  useEffect(() => {
    const unregisterCtx = registerReportExportContextProvider(() => {
      const appState = useAppStore.getState();
      const taskState = useTaskModeStore.getState();
      return {
        environmentId: appState.activeEnvironmentId,
        environmentSwitchToken: appState.environmentSwitchToken,
        activeAttemptId: taskState.activeAttemptId,
      };
    });

    const unregisterListener = registerReportExportListener(async (payload) => {
      if (payload.format !== 'pdf-portrait' && payload.format !== 'pdf-landscape') {
        return;
      }
      const envId = payload.startContext?.environmentId ?? useAppStore.getState().activeEnvironmentId;
      if (!envId.startsWith('task-attempt:')) {
        return;
      }
      await useTaskModeStore.getState().captureArtifactForActiveAttempt({
        kind: 'report-pdf',
        fileName: payload.filename,
        mimeType: payload.mimeType,
        bytes: payload.bytes,
        reportName: payload.spec.reportName,
        reportFilters: payload.spec.filters,
        generatedAt: payload.spec.generatedAt,
        expectedAttemptId: payload.startContext?.activeAttemptId ?? undefined,
        expectedNamespace: payload.startContext?.environmentId,
        expectedEnvironmentSwitchToken: payload.startContext?.environmentSwitchToken,
      });
    });

    return () => {
      unregisterCtx();
      unregisterListener();
    };
  }, []);

  const handleStartLesson = useCallback(
    (lessonId: string) => {
      const lesson = getLessonById(lessonId);
      if (!lesson) return;
      startLessonStore(lessonId);
      navigate(lesson.startingRoute);
    },
    [navigate, startLessonStore]
  );

  const handleResumeLesson = useCallback(
    (lessonId: string) => {
      const lesson = getLessonById(lessonId);
      if (!lesson) return;
      resumeLessonStore(lessonId);
      if (!isRouteAllowedForLesson(location.pathname, lesson)) {
        navigate(lesson.startingRoute);
      }
    },
    [location.pathname, navigate, resumeLessonStore]
  );

  const handleReturnToRoute = useCallback(
    (route: string) => {
      navigate(route);
    },
    [navigate]
  );

  return (
    <>
      {children}
      <SpotlightOverlay />
      <LessonDrawer
        onStartLesson={handleStartLesson}
        onReturnToRoute={handleReturnToRoute}
      />
      <LessonCatalogModal
        onStartLesson={handleStartLesson}
        onResumeLesson={handleResumeLesson}
      />
      <TaskModeDrawer />
      <PracticeModeBar />
    </>
  );
};
