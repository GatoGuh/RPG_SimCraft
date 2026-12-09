import { Component } from 'react'

/**
 * Si algo de dentro falla al cargar o al pintarse (por ejemplo, el medallón 3D sin WebGL o
 * con su código sin poder descargarse), muestra `fallback` y avisa con `onError`, en vez de
 * dejar la página en negro.
 */
export default class ErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error) {
    console.error(error)
    this.props.onError?.(error)
  }

  render() {
    return this.state.failed ? (this.props.fallback ?? null) : this.props.children
  }
}
