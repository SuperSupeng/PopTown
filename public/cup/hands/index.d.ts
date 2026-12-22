type Shape = { rim: number; belly: number; tall: number }
type Hand = { x: number; y: number }[]
export function gestureTracker(): (
  hands: Hand[],
  aspect: number,
  shape: Shape,
) => {
  mode: 'idle' | 'body' | 'rim'
  shape?: Shape
}
export function startHands(settings: {
  container: HTMLElement
  getShape: () => Shape
  onShape: (shape: Shape) => void
  onStatus: (status: string) => void
}): () => void
