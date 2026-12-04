import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-confirmation-modal',
  standalone: true,
  template: `
    <div class="modal-overlay">
      <div class="modal-content">
        <div class="modal-header">
          <h2 class="modal-title">Leave Interview Session?</h2>
        </div>

        <div class="modal-body">
          <p class="modal-description">
            Your current interview progress is being tracked. You can continue this session later
            from History.
          </p>
        </div>

        <div class="modal-footer">
          <button (click)="cancel()" class="btn btn-secondary">Stay Here</button>
          <button (click)="confirm()" class="btn btn-primary">Leave Interview</button>
        </div>
      </div>
    </div>
  `,
  styles: `
    .modal-overlay {
      position: fixed;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(0, 0, 0, 0.5);
      backdrop-filter: blur(4px);
      z-index: 50;
      animation: fadeIn 0.2s ease-out;
    }

    @keyframes fadeIn {
      from {
        opacity: 0;
      }
      to {
        opacity: 1;
      }
    }

    .modal-content {
      position: relative;
      width: 90%;
      max-width: 400px;
      background: linear-gradient(135deg, rgba(10, 14, 26, 0.95) 0%, rgba(6, 8, 15, 0.95) 100%);
      border: 1px solid rgba(129, 97, 211, 0.2);
      border-radius: 12px;
      box-shadow:
        0 20px 60px rgba(0, 0, 0, 0.4),
        0 0 40px rgba(129, 97, 211, 0.15);
      animation: slideUp 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      overflow: hidden;
    }

    @keyframes slideUp {
      from {
        opacity: 0;
        transform: translateY(20px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    .modal-header {
      padding: 24px 24px 16px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.05);
    }

    .modal-title {
      margin: 0;
      font-size: 16px;
      font-weight: 600;
      color: #ffffff;
      letter-spacing: 0.3px;
    }

    .modal-body {
      padding: 20px 24px;
    }

    .modal-description {
      margin: 0;
      font-size: 14px;
      line-height: 1.5;
      color: #cbd5e1;
    }

    .modal-footer {
      display: flex;
      gap: 12px;
      padding: 16px 24px;
      border-top: 1px solid rgba(255, 255, 255, 0.05);
    }

    .btn {
      flex: 1;
      padding: 10px 16px;
      font-size: 13px;
      font-weight: 500;
      border-radius: 6px;
      cursor: pointer;
      transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
      border: 1px solid transparent;
      outline: none;

      &:focus-visible {
        box-shadow: 0 0 0 2px rgba(129, 97, 211, 0.3);
      }

      &:active {
        transform: scale(0.98);
      }
    }

    .btn-secondary {
      background: rgba(255, 255, 255, 0.08);
      border-color: rgba(255, 255, 255, 0.1);
      color: #e2e8f0;

      &:hover {
        background: rgba(255, 255, 255, 0.12);
        border-color: rgba(255, 255, 255, 0.2);
      }
    }

    .btn-primary {
      background: linear-gradient(
        135deg,
        rgba(129, 97, 211, 0.2) 0%,
        rgba(139, 92, 246, 0.15) 100%
      );
      border-color: rgba(129, 97, 211, 0.4);
      color: #c4b5fd;

      &:hover {
        background: linear-gradient(
          135deg,
          rgba(129, 97, 211, 0.3) 0%,
          rgba(139, 92, 246, 0.25) 100%
        );
        border-color: rgba(129, 97, 211, 0.6);
        box-shadow: 0 0 20px rgba(129, 97, 211, 0.2);
      }
    }
  `,
})
export class ConfirmationModalComponent {
  readonly onConfirm = output<void>();
  readonly onCancel = output<void>();

  confirm(): void {
    this.onConfirm.emit();
  }

  cancel(): void {
    this.onCancel.emit();
  }
}
