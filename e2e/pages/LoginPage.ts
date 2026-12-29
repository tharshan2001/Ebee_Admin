import { BasePage } from './BasePage'

export class LoginPage extends BasePage {
  async login(email: string, password: string) {
    await this.submit(email, password)
    await this.page.waitForURL('/', { timeout: 10_000 })
  }

  /** Fills in and sends the form, whatever happens next. */
  async submit(email: string, password: string) {
    await this.page.goto('/login')
    await this.page.getByLabel('Email').fill(email)
    await this.page.getByLabel('Password', { exact: true }).fill(password)
    await this.page.getByRole('button', { name: 'Sign in' }).click()
  }

  /** The first-login welcome tour moves the page around; tests that aren't about it switch it off. */
  async skipTour() {
    await this.page.evaluate(() => {
      const auth = Object.values(localStorage).find(v => v.includes('"user"'))
      const id = auth && JSON.parse(auth).state?.user?.id
      if (id) localStorage.setItem(`ebee-tour-completed:${id}`, 'true')
    })
  }
}
