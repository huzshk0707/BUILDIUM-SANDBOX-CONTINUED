import React from 'react';
import { Link } from 'react-router-dom';
import { Clock, Info } from 'lucide-react';
import { PageHeader } from '../../components/primitives/PageHeader';
import { Button } from '../../components/primitives/Button';

export const RecurringTasksPage: React.FC = () => {
  return (
    <div className="p-6" data-testid="tasks.recurring.page">
      <PageHeader title="Recurring tasks" />

      <div className="max-w-[780px] rounded-[3px] border border-[#dce1e5] bg-white p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#eef5fb] text-[#2974a6]">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-bold text-[#22292f]">
                Recurring task schedules (Unverified evidence boundary)
              </h2>
              <span className="rounded bg-[#f0f3f5] px-2 py-0.5 text-[11px] font-semibold text-[#5c6873]">
                Preview boundary
              </span>
            </div>
            <p className="mt-2 text-[12.5px] leading-relaxed text-[#45505a]">
              Recurring task schedule creation was not executed in the verified Buildium trial
              corpus. To avoid fabricating unverified recurrence rules, automated generation is
              intentionally excluded here. Create individual tasks in{' '}
              <Link to="/tasks/all" className="font-medium text-[#2974a6] hover:underline">
                All tasks
              </Link>{' '}
              or group them inside{' '}
              <Link to="/tasks/all-projects" className="font-medium text-[#2974a6] hover:underline">
                All projects
              </Link>
              .
            </p>
            <div className="mt-4 flex items-center gap-2 rounded-[3px] border border-[#d6e4ee] bg-[#f4f8fb] px-3 py-2 text-[12px] text-[#355269]">
              <Info className="h-4 w-4 shrink-0 text-[#2974a6]" />
              <span>0 recurring task schedules in the current sandbox environment.</span>
            </div>
            <div className="mt-4 flex gap-2">
              <Link to="/tasks/add/to-do">
                <Button variant="primary">Add one-time To do</Button>
              </Link>
              <Link to="/tasks/all">
                <Button variant="secondary">Open All tasks</Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
