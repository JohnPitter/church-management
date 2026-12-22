import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { ConfirmDialogProvider, useConfirmDialog } from '../ConfirmDialog';

function DialogActions({ onResult }: { onResult: (result: boolean | string | null) => void }) {
  const { confirm, prompt } = useConfirmDialog();
  return (
    <>
      <button onClick={() => confirm({ title: 'Excluir registro', message: 'Tem certeza?', variant: 'danger' }).then(onResult)}>
        Excluir
      </button>
      <button onClick={() => prompt({ title: 'Editar', message: 'Informe um valor', inputLabel: 'Nome' }).then(onResult)}>
        Alterar
      </button>
    </>
  );
}

function openDialog(action: string) {
  const onResult = jest.fn();
  render(<ConfirmDialogProvider><DialogActions onResult={onResult} /></ConfirmDialogProvider>);
  fireEvent.click(screen.getByRole('button', { name: action }));
  return onResult;
}

it('permite cancelar uma confirmação de risco pelo teclado', async () => {
  const onResult = openDialog('Excluir');
  const dialog = screen.getByRole('dialog', { name: 'Excluir registro' });
  expect(dialog.querySelector('.confirmation-icon svg')).toBeInTheDocument();
  const cancel = screen.getByRole('button', { name: 'Cancelar' });
  expect(cancel).toHaveFocus();
  fireEvent.keyDown(cancel, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  await Promise.resolve();
  expect(onResult).toHaveBeenCalledWith(false);
});

it('associa o rótulo ao campo e confirma o valor com Enter', async () => {
  const onResult = openDialog('Alterar');
  const input = screen.getByRole('textbox', { name: 'Nome' });
  fireEvent.change(input, { target: { value: 'Grupo' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  await Promise.resolve();
  expect(onResult).toHaveBeenCalledWith('Grupo');
});
