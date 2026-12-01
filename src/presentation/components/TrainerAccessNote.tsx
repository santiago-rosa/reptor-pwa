/** Plain-language explanation of what connecting with a trainer grants. */
export function TrainerAccessNote({ trainerName }: { trainerName: string }) {
  return (
    <p className="text-xs text-gray-400">
      {trainerName} will be able to view your workout history and progress, and create or edit your plans and
      routines. Your existing data stays yours. You can disconnect anytime from your Profile.
    </p>
  )
}
