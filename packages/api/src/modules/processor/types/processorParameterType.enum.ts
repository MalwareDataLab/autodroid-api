import { registerEnumType } from "type-graphql";

enum PROCESSOR_PARAMETER_TYPE {
  STRING = "STRING",
  INTEGER = "INTEGER",
  FLOAT = "FLOAT",
  BOOLEAN = "BOOLEAN",
  FLAG = "FLAG",
  SELECT = "SELECT",
  MULTI_SELECT = "MULTI_SELECT",
  INTEGER_LIST = "INTEGER_LIST",
  FLOAT_LIST = "FLOAT_LIST",
  STRING_LIST = "STRING_LIST",
  BOOLEAN_LIST = "BOOLEAN_LIST",
}

registerEnumType(PROCESSOR_PARAMETER_TYPE, {
  name: "PROCESSOR_PARAMETER_TYPE",
  valuesConfig: {
    STRING: { description: "Any non-empty text, passed as one value." },
    INTEGER: { description: "A whole number, passed as one value." },
    FLOAT: { description: "A decimal number, passed as one value." },
    BOOLEAN: {
      description:
        'True or false, written as true/false, yes/no, on/off, t/f, y/n or 1/0 in any letter case and stored as "true" or "false". It passes the parameter\'s true_value or false_value as one value.',
    },
    FLAG: {
      description:
        "True or false, written as for BOOLEAN. True passes the argument alone, with no value; false leaves it out.",
    },
    SELECT: {
      description: "One of the parameter's options, passed as one value.",
    },
    MULTI_SELECT: {
      description:
        "One or more of the parameter's options, separated by commas, each passed as its own value after the argument, or all as one comma-separated value when the parameter is comma-joined.",
    },
    INTEGER_LIST: {
      description:
        "One or more whole numbers separated by commas, in order and repeats allowed, each passed as its own value after the argument, or all as one comma-separated value when the parameter is comma-joined.",
    },
    FLOAT_LIST: {
      description:
        "One or more decimal numbers separated by commas, in order and repeats allowed, each passed as its own value after the argument, or all as one comma-separated value when the parameter is comma-joined. Unless comma-joined, a negative number cannot use an exponent, because the processor would read it as an option.",
    },
    STRING_LIST: {
      description:
        "One or more texts separated by commas, in order and repeats allowed, each passed as its own value after the argument, or all as one comma-separated value when the parameter is comma-joined. Unless comma-joined, a text cannot start with a dash.",
    },
    BOOLEAN_LIST: {
      description:
        "One or more true or false values separated by commas, each written as for BOOLEAN, in order and repeats allowed. Each passes the parameter's true_value or false_value as its own value after the argument, or all as one comma-separated value when the parameter is comma-joined.",
    },
  },
});

export { PROCESSOR_PARAMETER_TYPE };
