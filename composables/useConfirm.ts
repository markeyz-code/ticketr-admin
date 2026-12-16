export type ConfirmDialogOptions = {
  title: string;
  message?: string;
  detail?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
};

let pendingResolver: ((value: boolean) => void) | null = null;

export function useConfirm() {
  const dialog = useState('confirm-dialog', () => ({
    open: false,
    title: '',
    message: '',
    detail: '',
    confirmLabel: 'Delete',
    cancelLabel: 'Cancel',
    tone: 'danger' as 'danger' | 'primary',
  }));

  function confirmAction(options: ConfirmDialogOptions): Promise<boolean> {
    return new Promise((resolve) => {
      pendingResolver = resolve;
      dialog.value = {
        open: true,
        title: options.title,
        message: options.message || '',
        detail: options.detail || '',
        confirmLabel: options.confirmLabel || 'Delete',
        cancelLabel: options.cancelLabel || 'Cancel',
        tone: options.tone || 'danger',
      };
    });
  }

  function resolveConfirm(value: boolean) {
    dialog.value.open = false;
    const resolver = pendingResolver;
    pendingResolver = null;
    resolver?.(value);
  }

  return { dialog, confirmAction, resolveConfirm };
}
