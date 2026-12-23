'use client';
import AddCategoryModal from '@/features/Empresa/CCT/components/AddCategoryModal';
import AddCovenantModal from '@/features/Empresa/CCT/components/AddCovenantModal';
import AddGuildModal from '@/features/Empresa/CCT/components/AddGuildModal';
import DeleteCovenantButton from '@/features/Empresa/CCT/components/DeleteCovenantButton';
import { PermissionGuard } from '@/features/Permissions/components/PermissionGuard';
import { cn } from '@/lib/utils';
import { ChevronDown, ChevronRight, FileText, FolderClosed, FolderOpen } from 'lucide-react';
import React, { useState } from 'react';
import { splitCovenantName } from '../lib/covenant-label';
import type { TreeNodeData } from '../lib/covenant-tree';

export type { TreeNodeData };

interface TreeNodeProps {
  node: TreeNodeData;
  level: number;
}

/** Nombre del nodo. En los convenios: número y rama destacados, y el detalle en una línea recortada. */
function NodeLabel({ node }: { node: TreeNodeData }) {
  if (node.type !== 'convenio') return <span className="min-w-0 break-words">{node.name}</span>;

  const { code, title, detail } = splitCovenantName(node.name);
  const categories = node.children?.length ?? 0;
  return (
    <span className="block min-w-0" title={node.name}>
      <span className="flex min-w-0 flex-wrap items-baseline gap-x-2 sm:flex-nowrap">
        {code && <span className="shrink-0 font-mono text-xs font-semibold text-muted-foreground">{code}</span>}
        <span className="min-w-0 break-words font-medium sm:truncate">{title}</span>
        <span className="shrink-0 text-xs text-muted-foreground">
          {categories === 1 ? '1 categoría' : `${categories} categorías`}
        </span>
      </span>
      {detail && <span className="line-clamp-1 text-xs font-normal text-muted-foreground">{detail}</span>}
    </span>
  );
}

export const TreeNode: React.FC<TreeNodeProps> = ({ node, level }) => {
  const [isOpen, setIsOpen] = useState(false);

  const toggleOpen = () => setIsOpen(!isOpen);

  const renderIcon = () => {
    if (node.children) {
      return isOpen ? (
        <FolderOpen className="h-4 w-4 shrink-0 text-warn" />
      ) : (
        <FolderClosed className="h-4 w-4 shrink-0 text-warn" />
      );
    }
    return <FileText className="h-4 w-4 shrink-0 text-info" />;
  };

  return (
    <div>
      <div
        className={cn(
          'flex cursor-pointer items-center rounded px-1 hover:bg-accent',
          node.type === 'convenio' ? 'py-2' : 'py-1',
          level === 0 && 'font-semibold'
        )}
        style={{ paddingLeft: `${level * 1.25}rem` }}
      >
        <div
          className={cn(
            'flex w-full min-w-0 justify-between',
            // En el celular las acciones del convenio van debajo del nombre: al lado no entran.
            node.type === 'convenio' ? 'flex-col gap-1 sm:flex-row sm:items-center sm:gap-3' : 'items-center gap-3'
          )}
        >
          <button
            type="button"
            className="flex min-w-0 flex-grow items-center gap-2 rounded text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            onClick={toggleOpen}
            aria-expanded={node.children ? isOpen : undefined}
          >
            {node.children &&
              (isOpen ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0" />)}
            {renderIcon()}
            <NodeLabel node={node} />
          </button>

          <div className="shrink-0">
            {node.type === 'sindicatoPadre' && (
              <PermissionGuard module="configuracion" tab="convenios" action="create">
                <AddGuildModal />
              </PermissionGuard>
            )}
            {node.type === 'sindicato' && (
              <PermissionGuard module="configuracion" tab="convenios" action="create">
                <AddCovenantModal guildInfo={{ name: node.name, id: node.id }} />
              </PermissionGuard>
            )}
            {node.type === 'convenio' && (
              <div className="flex items-center justify-end gap-1">
                <PermissionGuard module="configuracion" tab="convenios" action="create">
                  <AddCategoryModal covenantInfo={{ name: node.name, id: node.id }} />
                </PermissionGuard>
                <PermissionGuard module="configuracion" tab="convenios" action="delete">
                  <DeleteCovenantButton covenant={{ name: node.name, id: node.id }} />
                </PermissionGuard>
              </div>
            )}
          </div>
        </div>
      </div>
      {isOpen && node.children && (
        // Los convenios de un sindicato van separados por una línea: sus nombres son largos y sin
        // división no se distingue dónde termina uno y empieza el otro.
        <div className={cn(node.type === 'sindicato' && 'divide-y divide-border')}>
          {node.children.map((child) => (
            <TreeNode key={child.id} node={child} level={level + 1} />
          ))}
        </div>
      )}
    </div>
  );
};
