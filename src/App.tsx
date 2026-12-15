import { useEffect, useState } from 'react'
import type { Tables } from './database.types'
import { supabase } from './lib/supabaseClient'

export default function App() { // https://supabase.com/docs/guides/getting-started/quickstarts/reactjs
  const [posts, setPosts] = useState<Tables<'posts'>[]>([])
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    getPublishedPosts()
  }, [])

  async function getPublishedPosts() {
    const { data, error } = await supabase
      .from('posts')
      .select()
      .eq('published', true)
    if (error) {
      setErrorMessage(error.message)
      return
    }
    setPosts(data)
  }

  return (
    <main>
      <h1>supabase-starter</h1>
      {errorMessage && <p role="alert">{errorMessage}</p>}
      <ul>
        {posts.map((post) => (
          <li key={post.id}>
            <strong>{post.title}</strong> {post.body}
          </li>
        ))}
      </ul>
    </main>
  )
}
