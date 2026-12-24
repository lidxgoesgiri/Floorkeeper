const ENTRY = 'examples/community/lidxgoesgiri-floorkeeper-loan';
const TOOL = `dotnet run --project ${ENTRY}/Floorkeeper.Tool --`;

/** The way from an empty folder to the numbers of the first screen, as the README of the entry gives it. */
export const commands = [
  {
    title: 'Get the code',
    note: 'The pull request, with the Engine it was run on.',
    code: 'git clone --depth 1 --branch feat/floorkeeper-loan https://github.com/lidxgoesgiri/bytex\ncd bytex',
  },
  {
    title: 'Download the prices',
    note: '36 files, 1 MB. Each must match its checksum.',
    code: `${TOOL} data --config ${ENTRY}/backtest.json`,
  },
  {
    title: 'Build the strategy',
    code: `dotnet build ${ENTRY}/Floorkeeper.Strategies -c Release -o ./plugins/floorkeeper-loan`,
  },
  {
    title: 'Run the year',
    code: `dotnet run --project src/Bytex.Cli -- --plugins ./plugins/floorkeeper-loan backtest --config ${ENTRY}/backtest.json --output ./reports`,
  },
  {
    title: 'Compare it with ours',
    note: 'Prints match, or names the first order, payment or balance that differs.',
    code: `${TOOL} verify --expected ${ENTRY}/result.json --actual ./reports/floorkeeper-loan-btc/result.json`,
  },
];
