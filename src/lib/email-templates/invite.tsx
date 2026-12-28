import * as React from 'react'
import { Button, Heading, Text } from '@react-email/components'
import { BrandEmail, button, h1, muted, text } from './brand-shell'

interface InviteEmailProps {
  siteName: string
  siteUrl: string
  confirmationUrl: string
}

export const InviteEmail = ({ siteName, confirmationUrl }: InviteEmailProps) => (
  <BrandEmail preview={`Você foi convidado para a ${siteName}`}>
    <Heading style={h1}>Você foi convidado</Heading>
    <Text style={text}>
      Você recebeu um convite para participar da {siteName}. Clique abaixo para aceitar
      o convite e criar seu acesso.
    </Text>
    <Button style={button} href={confirmationUrl}>
      Aceitar convite
    </Button>
    <Text style={muted}>
      Se você não esperava este convite, pode ignorar este e-mail com segurança.
    </Text>
  </BrandEmail>
)

export default InviteEmail
