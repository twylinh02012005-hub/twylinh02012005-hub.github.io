import { useMemo } from 'react';
import { useCalmStowage } from '../../../hooks/useCalmStowage';
import { cargoByPort } from '../../../services/cargoByPort';
import { LESSONS } from '../../../services/lessons';
import { SectionTitle } from '../../math/FormulaStep';
import { BookingsTable } from './autoStow/BookingsTable';
import { CurrentLoad } from './autoStow/CurrentLoad';
import { LessonCard } from './autoStow/LessonCard';
import { PlanActions } from './autoStow/PlanActions';
import { PortCalls } from './autoStow/PortCalls';

export function AutoStowWindow() {
  const { bookings, containers, lessonId } = useCalmStowage();
  const ports = useMemo(() => cargoByPort(containers), [containers]);
  return (
    <div className="space-y-4">
      <BookingsTable bookings={bookings} />
      <PlanActions bookings={bookings} />
      <CurrentLoad ports={ports} />
      <PortCalls ports={ports} />
      <section>
        <SectionTitle>4. Bài học thiết lập sẵn</SectionTitle>
        <div className="space-y-1.5">
          {LESSONS.map((lesson) => <LessonCard key={lesson.id} lesson={lesson} active={lesson.id === lessonId} />)}
        </div>
      </section>
    </div>
  );
}
