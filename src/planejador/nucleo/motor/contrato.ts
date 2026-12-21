/**
 * Contrato único dos motores de "Medir sozinho" (DIRETOR, seção 5.2). Generaliza o DetectorMarcosATQ de
 * autoMarcos.ts: qualquer motor (o clássico da ATQ, o por atlas deste pacote, um ONNX futuro do PC) entrega
 * marcos com confiança de 0 a 1 e a tela decide o que mostra pelos limiares fixos abaixo.
 */
import type { Vec } from '../geometria'

export interface MarcoSugerido {
  id: string
  /** null = não achado (fica "para você marcar") */
  p: Vec | null
  confianca: number
  /** "por que achei aqui", uma linha */
  motivo?: string
}
export interface ResultadoMotor { marcos: MarcoSugerido[]; avisos?: string[]; ms: number }
export interface MotorMarcos {
  ferramenta: string
  versao: string
  detectar(img: ImageData, dica?: { lado?: 'D' | 'E'; mmPx?: number }): Promise<ResultadoMotor>
}

/** Limiares de exibição fixos na tela: alta ≥ 0,75; média 0,45–0,75; baixa < 0,45 (não colocado). */
export const LIMIAR_ALTA = 0.75
export const LIMIAR_MEDIA = 0.45
export type NivelMotor = 'alta' | 'moderada' | 'baixa'
export const nivelMotor = (c: number): NivelMotor => (c >= LIMIAR_ALTA ? 'alta' : c >= LIMIAR_MEDIA ? 'moderada' : 'baixa')

export const AVISO_MEDIR_SOZINHO = 'Automático: pode errar. Confira cada ponto.'
