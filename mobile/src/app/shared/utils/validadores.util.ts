import type { Cargo } from '../../core/types/dominio.types';
import { DIGITOS_POR_CARGO } from '../../core/types/dominio.types';

export function apenasDigitos(valor: string): string {
	return valor.replace(/\D/g, '');
}

export function cpfValido(valor: string): boolean {
	const digitos = apenasDigitos(valor);
	if (digitos.length !== 11 || /^(\d)\1{10}$/.test(digitos)) {
		return false;
	}
	const calcularDigito = (base: string, pesoInicial: number): number => {
		let soma = 0;
		for (let i = 0; i < base.length; i++) {
			soma += Number(base[i]) * (pesoInicial - i);
		}
		const resto = (soma * 10) % 11;
		return resto === 10 ? 0 : resto;
	};
	const primeiro = calcularDigito(digitos.slice(0, 9), 10);
	const segundo = calcularDigito(digitos.slice(0, 10), 11);
	return primeiro === Number(digitos[9]) && segundo === Number(digitos[10]);
}

export function formatarCpf(valor: string): string {
	const d = apenasDigitos(valor).slice(0, 11);
	if (d.length <= 3) {
		return d;
	}
	if (d.length <= 6) {
		return `${d.slice(0, 3)}.${d.slice(3)}`;
	}
	if (d.length <= 9) {
		return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
	}
	return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

export function tituloEleitorValido(valor: string): boolean {
	return /^[0-9]{12}$/.test(apenasDigitos(valor));
}

export function numeroValidoParaCargo(numero: string, cargo: Cargo): boolean {
	const esperado = DIGITOS_POR_CARGO[cargo];
	return /^[1-9][0-9]*$/.test(numero) && numero.length === esperado;
}

export function formatarDataBr(isoDate: string): string {
	if (!isoDate) {
		return '';
	}
	const partes = isoDate.slice(0, 10).split('-');
	if (partes.length !== 3) {
		return isoDate;
	}
	return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

export function formatarHoraCurta(horario: string): string {
	return horario ? horario.slice(0, 5) : '';
}

export function formatarDataHoraBr(isoDateTime: string | null | undefined): string {
	if (!isoDateTime) {
		return '—';
	}
	const data = new Date(isoDateTime);
	if (Number.isNaN(data.getTime())) {
		return isoDateTime;
	}
	return data.toLocaleString('pt-BR', {
		day: '2-digit',
		month: '2-digit',
		year: 'numeric',
		hour: '2-digit',
		minute: '2-digit',
	});
}

export function dataHojeIso(): string {
	const agora = new Date();
	const ano = agora.getFullYear();
	const mes = String(agora.getMonth() + 1).padStart(2, '0');
	const dia = String(agora.getDate()).padStart(2, '0');
	return `${ano}-${mes}-${dia}`;
}
