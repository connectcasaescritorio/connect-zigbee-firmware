const {deviceEndpoints, onOff, enumLookup, binary, numeric} = require('zigbee-herdsman-converters/lib/modernExtend');
const reporting = require('zigbee-herdsman-converters/lib/reporting');
const constants = require('zigbee-herdsman-converters/lib/constants');

// ============================================================
// LINHA TOUCH ConnectCasa - interruptor 4x2 1 canal(is) (TS0001-CT1).
// Doutrina touch: mapeamento tecla->rele FIXO (entrada N -> saida N),
// unica config por tecla = interruptor/pulsador, com backlight de 3 modos.
// Endpoints: teclas 1..1, reles 2..2.
// ============================================================

const N = 1;

function endpoints(n) {
    const e = {};
    for (let i = 1; i <= n; i++) e[`s${i}`] = i;
    for (let i = 1; i <= n; i++) e[`l${i}`] = n + i;
    return e;
}

const tecla = (i) => [
    enumLookup({
        name: `tipo_l${i}`, endpointName: `s${i}`,
        lookup: {interruptor: 0, pulsador: 1, pulsador_nf: 2},
        cluster: 'genOnOffSwitchCfg', attribute: {ID: 0xff00, type: 0x30},
        description: `Tecla ${i}: interruptor (mantido) ou pulsador (momentaneo); pulsador_nf = normalmente fechado`,
        entityCategory: 'config',
    }),
    enumLookup({
        name: `funcao_l${i}`, endpointName: `s${i}`,
        lookup: {normal: 1, cena: 0},
        cluster: 'genOnOffSwitchCfg', attribute: {ID: 0xff01, type: 0x30},
        description: `Tecla ${i}: normal (aciona o rele fixo) ou cena (desacoplada)`,
        entityCategory: 'config',
    }),
    binary({
        name: `multiclick_l${i}`, endpointName: `s${i}`,
        valueOn: ['ON', 1], valueOff: ['OFF', 0],
        cluster: 'genOnOffSwitchCfg', attribute: {ID: 0xff06, type: 0x30},
        description: `Tecla ${i}: habilita duplo/triplo/segurar`,
        entityCategory: 'config',
    }),
    enumLookup({
        name: `acao_l${i}`, endpointName: `s${i}`, access: 'STATE_GET',
        lookup: {solto: 0, press: 1, segurar: 2, single: 5, double: 6, triple: 7},
        cluster: 'genMultistateInput', attribute: 'presentValue',
        description: `Ultimo gesto da tecla ${i}`,
        entityCategory: 'diagnostic',
    }),
];

const relayNames = [];
for (let i = 1; i <= N; i++) relayNames.push(`l${i}`);
const teclas = [];
for (let i = 1; i <= N; i++) teclas.push(...tecla(i));

const definition = {
    zigbeeModel: ['TS0001-CT1'],
    model: 'Connect Touch 1CH (TS0001-CT1)',
    vendor: 'ConnectCasa',
    description: 'Interruptor touch 4x2 1 canal(is) ConnectCasa - linha touch (pulso, backlight 3 modos, cenas)',
    ota: true,
    extend: [
        deviceEndpoints({endpoints: endpoints(N)}),
        onOff({endpointNames: relayNames, powerOnBehavior: true}),
        ...teclas,
        enumLookup({
            name: 'backlight_mode',
            lookup: {desligado: 0, tradicional: 1, rosa: 2},
            cluster: 'genBasic', attribute: {ID: 0xff03, type: 0x30},
            description: 'Backlight: desligado / tradicional (azul apaga, vermelho liga) / rosa (azul+vermelho)',
            entityCategory: 'config',
        }),
        numeric({
            name: 'reset_por_toques', cluster: 'genBasic', attribute: {ID: 0xff02, type: 0x20},
            valueMin: 0, valueMax: 255,
            description: 'Numero de toques na tecla (segurando o ultimo) para resetar de fabrica. 0 = desativado.',
            entityCategory: 'config',
        }),
        enumLookup({
            name: 'reset_now', lookup: {nao: 0, RESETAR: 1},
            cluster: 'genBasic', attribute: {ID: 0xff14, type: 0x20},
            description: 'RESET: limpa a NVM e sai da rede. Depois, parear de novo.',
            entityCategory: 'config',
        }),
        enumLookup({
            name: 'restaurar_fabrica', lookup: {nao: 0, LIMPAR_TUDO: 90},
            cluster: 'genBasic', attribute: {ID: 0xff04, type: 0x20},
            description: 'PERIGO: LIMPAR_TUDO apaga a NVM inteira (restauracao total)',
            entityCategory: 'config',
        }),
    ],
    meta: {multiEndpoint: true},
    configure: async (device, coordinatorEndpoint) => {
        for (let i = 1; i <= N; i++) {
            const ep = device.getEndpoint(i);
            await reporting.bind(ep, coordinatorEndpoint, ['genMultistateInput']);
            await ep.configureReporting('genMultistateInput', [{
                attribute: {ID: 0x0055, type: 0x21},
                minimumReportInterval: 0,
                maximumReportInterval: constants.repInterval.MAX,
                reportableChange: 1,
            }]);
        }
    },
};

module.exports = definition;
