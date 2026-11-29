const COMMON_WEAK_PASSWORDS = [
  'password',
  '123456',
  'qwerty',
  'pedxo',
  'admin',
  'welcome',
  'letmein',
  'iloveyou',
  'abc123',
  'passw0rd',
  '000000',
  '111111',
  'asdfgh',
  'zxcvbn',
]

const COMMON_WEAK_PINS = new Set([
  '102030',
  '135790',
  '246810',
  '010203',
  '123450',
  '100000',
  '200000',
  '999000',
  '112233',
  '121212',
  '696969',
  '000001',
])

export interface PasswordChecks {
  minLength: boolean
  hasUpper: boolean
  hasLower: boolean
  hasNumber: boolean
  hasSpecial: boolean
  notCommonOrPersonal: boolean
  isValid: boolean
  error: string | null
}

export function getPasswordChecks(
  password: string,
  context?: { email?: string; firstName?: string; lastName?: string },
): PasswordChecks {
  const minLength = password.length >= 8
  const hasUpper = /[A-Z]/.test(password)
  const hasLower = /[a-z]/.test(password)
  const hasNumber = /\d/.test(password)
  const hasSpecial = /[^A-Za-z0-9]/.test(password)

  let personalOrCommonError: string | null = null
  const lower = password.toLowerCase()

  for (const weak of COMMON_WEAK_PASSWORDS) {
    if (lower.includes(weak)) {
      personalOrCommonError = `Password is too easy to guess (contains '${weak}').`
      break
    }
  }

  if (!personalOrCommonError && context?.email) {
    const localPart = context.email.split('@')[0]?.trim().toLowerCase()
    if (localPart && localPart.length >= 4 && lower.includes(localPart)) {
      personalOrCommonError = 'Password must not contain your email address.'
    }
  }

  if (!personalOrCommonError && context?.firstName) {
    const first = context.firstName.trim().toLowerCase()
    if (first.length >= 3 && lower.includes(first)) {
      personalOrCommonError = 'Password must not contain your first name.'
    }
  }

  if (!personalOrCommonError && context?.lastName) {
    const last = context.lastName.trim().toLowerCase()
    if (last.length >= 3 && lower.includes(last)) {
      personalOrCommonError = 'Password must not contain your last name.'
    }
  }

  const notCommonOrPersonal = personalOrCommonError === null

  let error: string | null = null
  if (!minLength) error = 'Password must be at least 8 characters long.'
  else if (!hasUpper) error = 'Password must include at least one uppercase letter.'
  else if (!hasLower) error = 'Password must include at least one lowercase letter.'
  else if (!hasNumber) error = 'Password must include at least one number.'
  else if (!hasSpecial) error = 'Password must include at least one special character (e.g. !@#$%).'
  else if (personalOrCommonError) error = personalOrCommonError

  const isValid =
    minLength &&
    hasUpper &&
    hasLower &&
    hasNumber &&
    hasSpecial &&
    notCommonOrPersonal

  return {
    minLength,
    hasUpper,
    hasLower,
    hasNumber,
    hasSpecial,
    notCommonOrPersonal,
    isValid,
    error,
  }
}

export function validateStrongPin(pin: string): string | null {
  if (!/^\d{6}$/.test(pin)) {
    return 'Transaction PIN must be exactly 6 numeric digits.'
  }

  if (/^(\d)\1{5}$/.test(pin)) {
    return 'Transaction PIN cannot be all identical digits (e.g. 111111).'
  }

  if (
    '01234567890123456789'.includes(pin) ||
    '98765432109876543210'.includes(pin)
  ) {
    return 'Transaction PIN cannot be a sequential number (e.g. 123456 or 654321).'
  }

  if (
    /^(\d\d)\1{2}$/.test(pin) ||
    /^(\d{3})\1$/.test(pin) ||
    /^(\d)\1(\d)\2(\d)\3$/.test(pin) ||
    /^(\d)\1\1(\d)\2\2$/.test(pin) ||
    pin === pin.split('').reverse().join('')
  ) {
    return 'Transaction PIN cannot use repeating or mirrored patterns.'
  }

  if (COMMON_WEAK_PINS.has(pin)) {
    return 'Transaction PIN is too common. Choose a less predictable 6-digit PIN.'
  }

  if (new Set(pin).size < 3) {
    return 'Transaction PIN must use at least 3 different digits.'
  }

  return null
}
