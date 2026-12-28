/**
 * An error the user is meant to read (P25.2). The message stays English (logs, tests); the UI
 * shows `code` + `params` in the user's language. Programmer errors ("ID is required") stay
 * plain `Error`s: a user never causes them.
 */
export type AppErrorCode =
  | 'invalidEmail'
  | 'chooseClient'
  | 'exerciseNameRequired'
  | 'exerciseNameTooLong'
  | 'exerciseNameTaken'
  | 'chooseMuscleGroup'
  | 'chooseEquipment'
  | 'planNameRequired'
  | 'routineNameRequired'
  | 'inviteInvalid'
  | 'onlyFinishedEditable'
  | 'titleRequired'
  | 'titleTooLong'
  | 'exerciseNotSaved'
  | 'exerciseNeedsSet'
  | 'setWeightInvalid'
  | 'setRepsInvalid'
  | 'setRpeInvalid'
  | 'feedbackTooLong'
  | 'nameRequired'
  | 'nameTooLong'
  | 'notesTooLong'
  | 'importChooseOne'
  | 'importChooseMany'
  | 'importRoutineEmpty'
  | 'paymentPlanTooLong'
  | 'deleteNeedsConnection'
  | 'workoutSyncing'
  | 'gymNameRequired'
  | 'gymNameTooLong'
  | 'feeAmountInvalid'
  | 'dueDayInvalid'
  | 'graceDaysInvalid'
  | 'paymentAliasTooLong'
  | 'paymentHolderTooLong'
  | 'paymentAmountInvalid'
  | 'paymentTooLarge'
  | 'paymentDateRequired'
  | 'chargeHasPayments'
  | 'chargeDescriptionRequired'
  | 'chargeDescriptionTooLong'
  | 'chargeDueDateRequired'

export type AppErrorParams = Record<string, string | number>

export class AppError extends Error {
  readonly code: AppErrorCode
  readonly params: AppErrorParams

  constructor(code: AppErrorCode, message: string, params: AppErrorParams = {}) {
    super(message)
    this.name = 'AppError'
    this.code = code
    this.params = params
  }
}

export const isAppError = (err: unknown): err is AppError => err instanceof AppError

/**
 * A problem found while checking input that isn't thrown, such as an import's validation
 * messages (P25.2): the English `message` plus a `code` and `params` the UI can translate.
 */
export interface Issue {
  code: string
  params: AppErrorParams
  message: string
}
