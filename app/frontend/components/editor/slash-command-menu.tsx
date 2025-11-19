"use client"
import React, { useEffect, useState, useRef } from 'react'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { FileText, CheckSquare, GitBranch, Function, Table, Code, Ruler, Hash } from 'lucide-react'

export type SlashCommand = {
  id: string
  label: string
  description: string
  icon: React.ComponentType<{ className?: string }>
  template: string
}

export const slashCommands: SlashCommand[] = [
  {
    id: 'prd',
    label: 'PRD',
    description: 'Product Requirements Document',
    icon: FileText,
    template: `# Title\n\n## Goals\n- \n\n## Non-Goals\n- \n\n## Success Metrics\n- \n\n## Scope\n- \n`,
  },
  {
    id: 'checklist',
    label: 'Checklist',
    description: 'Task checklist',
    icon: CheckSquare,
    template: `# Checklist\n\n- [ ] Task 1\n- [ ] Task 2\n- [ ] Task 3\n`,
  },
  {
    id: 'mermaid',
    label: 'Mermaid Diagram',
    description: 'Insert Mermaid diagram',
    icon: GitBranch,
    template: '```mermaid\nsequenceDiagram\n    participant A\n    participant B\n    A->>B: Hello\n    B->>A: Hi\n```\n',
  },
  {
    id: 'math',
    label: 'Math (KaTeX)',
    description: 'Insert inline math',
    icon: Function,
    template: 'Inline math: $a^2 + b^2 = c^2$\n\nBlock math:\n\n$$\n\\int_0^\\infty e^{-x^2} dx = \\frac{\\sqrt{\\pi}}{2}\n$$\n',
  },
  {
    id: 'table',
    label: 'Table',
    description: 'Insert markdown table',
    icon: Table,
    template: `| Column 1 | Column 2 | Column 3 |\n| --- | --- | --- |\n| Row 1 | Value | Value |\n| Row 2 | Value | Value |\n`,
  },
  {
    id: 'code',
    label: 'Code Block',
    description: 'Insert fenced code block',
    icon: Code,
    template: '```javascript\nconst example = "hello";\nconsole.log(example);\n```\n',
  },
  {
    id: 'divider',
    label: 'Divider',
    description: 'Insert horizontal rule',
    icon: Ruler,
    template: '\n---\n\n',
  },
  {
    id: 'heading',
    label: 'Heading',
    description: 'Insert heading',
    icon: Hash,
    template: '# Heading\n\n',
  },
]

type SlashCommandMenuProps = {
  position: { top: number; left: number }
  onSelect: (template: string) => void
  onClose: () => void
}

export function SlashCommandMenu({ position, onSelect, onClose }: SlashCommandMenuProps) {
  const [selectedIndex, setSelectedIndex] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
        return
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setSelectedIndex((prev) => (prev + 1) % slashCommands.length)
        return
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault()
        setSelectedIndex((prev) => (prev - 1 + slashCommands.length) % slashCommands.length)
        return
      }

      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault()
        onSelect(slashCommands[selectedIndex].template)
        return
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [selectedIndex, onClose, onSelect])

  // Click outside to close
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose()
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [onClose])

  return (
    <div
      ref={containerRef}
      className="fixed z-50 w-72 rounded-lg border bg-popover p-0 shadow-lg"
      style={{
        top: `${position.top}px`,
        left: `${position.left}px`,
      }}
    >
      <Command className="rounded-lg border-none">
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>
          <CommandGroup heading="Insert">
            {slashCommands.map((cmd, index) => {
              const Icon = cmd.icon
              return (
                <CommandItem
                  key={cmd.id}
                  onSelect={() => onSelect(cmd.template)}
                  className={index === selectedIndex ? 'bg-accent' : ''}
                >
                  <Icon className="mr-2 h-4 w-4" />
                  <div className="flex flex-col">
                    <span className="font-medium">{cmd.label}</span>
                    <span className="text-xs text-muted-foreground">{cmd.description}</span>
                  </div>
                </CommandItem>
              )
            })}
          </CommandGroup>
        </CommandList>
      </Command>
    </div>
  )
}
