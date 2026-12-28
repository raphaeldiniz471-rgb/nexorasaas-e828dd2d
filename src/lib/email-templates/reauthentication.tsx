import * as React from 'react'
import { Heading, Text } from '@react-email/components'
import { BrandEmail, code, h1, muted, text } from './brand-shell'

interface ReauthenticationEmailProps {
  token: string
}

export const ReauthenticationEmail = ({ token }: ReauthenticationEmailProps) => (
  <BrandEmail preview="Seu código de verificação">
    <Heading style={h1}>Confirme sua identidade</Heading>
    <Text style={text}>Use o código abaixo para confirmar que é você:</Text>
    <Text style={code}>{token}</Text>
    <Text style={muted}>
      O código expira em pouco tempo. Se você não solicitou, ignore este e-mail.
    </Text>
  </BrandEmail>
)

export default ReauthenticationEmail
