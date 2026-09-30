import { Counter } from '@/features/counter'

export function App() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-8 p-8">
      <header className="text-center">
        <h1 className="text-3xl font-bold tracking-tight">Curious Learning</h1>
        <p className="text-muted-foreground">React · TypeScript · Vite · Tailwind · shadcn/ui</p>
      </header>
      <Counter max={10} />
    </main>
  )
}
