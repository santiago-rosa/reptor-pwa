import { useT } from '../i18n/useT'
/** Plain-language explanation of what connecting with a trainer grants. */
export function TrainerAccessNote({ trainerName }: { trainerName: string }) {
  const t = useT()
  return (
    <p className="text-xs text-gray-400">
      {t.invites.accessNote(trainerName)}
    </p>
  )
}
