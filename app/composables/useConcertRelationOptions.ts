import type { Ref } from 'vue'

export function useConcertRelationOptions<T extends { id: number }, Placeholder extends { id: number }>(
  options: Ref<T[]>,
  selectedIds: () => readonly (number | null)[],
  lookup: (id: number) => Promise<T>,
  placeholder: (id: number, loading: boolean) => Placeholder,
) {
  const pending = reactive(new Set<number>())
  const ids = computed(() => [...new Set(selectedIds().filter(id => id !== null))])
  const missingIds = () => {
    const known = new Set(options.value.map(option => option.id))
    return ids.value.filter(id => !known.has(id))
  }
  const items = computed(() => [
    ...missingIds().map(id => placeholder(id, pending.has(id))),
    ...options.value,
  ])
  const loading = computed(() => missingIds().some(id => pending.has(id)))

  let active = true
  onScopeDispose(() => { active = false })

  async function load(id: number) {
    pending.add(id)
    try {
      const option = await lookup(id)
      if (active && !options.value.some(item => item.id === id)) {
        options.value = [...options.value, option]
      }
    } catch {
      // The placeholder keeps the saved ID editable when its label cannot be loaded.
    } finally {
      pending.delete(id)
    }
  }

  watch(ids, () => {
    for (const id of missingIds()) {
      if (!pending.has(id)) void load(id)
    }
  }, { immediate: true })

  return { items, loading }
}
