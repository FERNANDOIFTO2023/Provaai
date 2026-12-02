/* Abertura acessível do menu no celular, sem faixa de cabeçalho. */
"use client";
import { useEffect, useRef } from 'react';
export default function WorkspaceHeader({ menuOpen, onMenu }: {
  menuOpen: boolean; onMenu: () => void;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const closeMenu = useRef(onMenu);
  closeMenu.current = onMenu;
  // O menu móvel conserva o foco enquanto aberto e devolve-o ao botão ao fechar.
  useEffect(() => {
    if (!menuOpen) return;
    const sidebar = document.getElementById('teacher-sidebar');
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    sidebar?.querySelector<HTMLButtonElement>('.sidebar-close')?.focus();
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); closeMenu.current(); }
      if (event.key !== 'Tab' || !sidebar) return;
      const items = [...sidebar.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')].filter(item => item.getClientRects().length > 0);
      const first = items[0], last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    const desktop = window.matchMedia('(min-width: 761px)');
    const resize = () => { if (desktop.matches) closeMenu.current(); };
    document.addEventListener('keydown', keyboard);
    desktop.addEventListener('change', resize);
    return () => { document.body.style.overflow = previousOverflow; document.removeEventListener('keydown', keyboard); desktop.removeEventListener('change', resize); trigger.current?.focus(); };
  }, [menuOpen]);
  return <button ref={trigger} type="button" className="icon-button workspace-menu-toggle" onClick={onMenu}
    aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'} aria-expanded={menuOpen} aria-controls="teacher-sidebar">Menu</button>;
}
