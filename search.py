import sys

def find_lines(filename, search_terms):
    with open(filename, 'r', encoding='utf-8') as f:
        for i, line in enumerate(f):
            for term in search_terms:
                if term in line:
                    print(f"{i+1}: {line.strip()}")
                    break

find_lines('src/app/clientes/[id]/page.tsx', ['scheduleActionPending', 'Agendamiento', 'agendamiento', 'flex gap-1', 'overflow-x-auto'])
