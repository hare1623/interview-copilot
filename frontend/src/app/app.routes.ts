import { Routes } from '@angular/router';

import { interviewLeaveGuard } from './core/guards/interview-leave.guard';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () =>
      import('./features/landing/landing-page.component').then((m) => m.LandingPageComponent),
  },
  {
    path: 'upload',
    loadComponent: () =>
      import('./features/upload/upload-page.component').then((m) => m.UploadPageComponent),
  },
  {
    path: 'interview/:sessionId',
    loadComponent: () =>
      import('./features/interview/interview-page.component').then(
        (m) => m.InterviewPageComponent,
      ),
    canDeactivate: [interviewLeaveGuard],
  },
  {
    path: 'history',
    loadComponent: () =>
      import('./features/history/history-page.component').then((m) => m.HistoryPageComponent),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
