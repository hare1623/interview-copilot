import { inject } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';

import { InterviewSessionService } from '../services/interview-session.service';

export interface InterviewLeaveAware {
  canLeaveInterview?: () => boolean | Promise<boolean>;
}

export const interviewLeaveGuard: CanDeactivateFn<InterviewLeaveAware> = (component) => {
  if (component.canLeaveInterview) {
    return component.canLeaveInterview();
  }

  const sessionService = inject(InterviewSessionService);
  if (!sessionService.sessionActive()) {
    return true;
  }

  return sessionService.requestLeave('');
};
