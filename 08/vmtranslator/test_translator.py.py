"""Automated unit tests for Nand2Tetris VM Translator (Chapters 7 & 8)."""

import tempfile
import unittest
from pathlib import Path

from code_writer import CodeWriter
from parser import Parser
from VMTranslator import main as vm_main
from web_demo import TranslationError, translate_project


class TestParser(unittest.TestCase):
    def test_parse_all_command_types_and_ignore_comments(self):
        vm_code = """
        // full line comment
        
        push constant 7   // inline comment
        pop local 2
        add
        label LOOP
        goto LOOP
        if-goto END
        function Foo.bar 3
        call Foo.baz 1
        return
        """
        with tempfile.TemporaryDirectory() as tmp:
            vm_file = Path(tmp) / "Sample.vm"
            vm_file.write_text(vm_code, encoding="utf-8")

            parser = Parser(str(vm_file))
            parsed = []
            while parser.has_more_lines():
                parser.advance()
                ctype = parser.command_type()
                a1 = None if ctype == Parser.C_RETURN else parser.arg1()
                a2 = (
                    parser.arg2()
                    if ctype
                    in (
                        Parser.C_PUSH,
                        Parser.C_POP,
                        Parser.C_FUNCTION,
                        Parser.C_CALL,
                    )
                    else None
                )
                parsed.append((ctype, a1, a2))

            self.assertEqual(
                parsed,
                [
                    (Parser.C_PUSH, "constant", 7),
                    (Parser.C_POP, "local", 2),
                    (Parser.C_ARITHMETIC, "add", None),
                    (Parser.C_LABEL, "LOOP", None),
                    (Parser.C_GOTO, "LOOP", None),
                    (Parser.C_IF, "END", None),
                    (Parser.C_FUNCTION, "Foo.bar", 3),
                    (Parser.C_CALL, "Foo.baz", 1),
                    (Parser.C_RETURN, None, None),
                ],
            )

    def test_unknown_command_raises_value_error(self):
        with tempfile.TemporaryDirectory() as tmp:
            vm_file = Path(tmp) / "Bad.vm"
            vm_file.write_text("mult\n", encoding="utf-8")
            parser = Parser(str(vm_file))
            parser.advance()
            with self.assertRaises(ValueError):
                parser.command_type()


class TestCodeWriterAndCLI(unittest.TestCase):
    def test_single_file_no_bootstrap_and_scoped_labels(self):
        vm_code = """
        function Main.calc 2
        push constant 10
        pop local 0
        push temp 3
        pop pointer 1
        label LOOP
        push local 0
        if-goto LOOP
        call Main.helper 1
        call Main.helper 2
        return
        """
        with tempfile.TemporaryDirectory() as tmp:
            vm_file = Path(tmp) / "Main.vm"
            vm_file.write_text(vm_code, encoding="utf-8")

            exit_code = vm_main(["VMTranslator.py", str(vm_file)])
            self.assertEqual(exit_code, 0)

            asm_file = Path(tmp) / "Main.asm"
            self.assertTrue(asm_file.exists())
            asm = asm_file.read_text(encoding="utf-8")

            # Single file must NOT include bootstrap
            self.assertNotIn("// bootstrap", asm)
            # Function & scoped label
            self.assertIn("(Main.calc)", asm)
            self.assertIn("(Main.calc$LOOP)", asm)
            self.assertIn("@Main.calc$LOOP", asm)
            # Unique return labels
            self.assertIn("(Main.calc$ret.0)", asm)
            self.assertIn("(Main.calc$ret.1)", asm)
            # temp 3 -> RAM[8], pointer 1 -> THAT
            self.assertIn("@8", asm)
            self.assertIn("@THAT", asm)
            # Return saves retAddr to R14 BEFORE overwriting *ARG
            ret_section = asm.split("// return", 1)[1]
            self.assertLess(ret_section.index("@R14"), ret_section.index("@ARG"))

    def test_directory_with_sys_vm_adds_bootstrap_and_isolates_statics(self):
        class1_vm = """
        function Class1.set 0
        push argument 0
        pop static 0
        push constant 0
        return
        """
        class2_vm = """
        function Class2.set 0
        push argument 0
        pop static 0
        push constant 0
        return
        """
        sys_vm = """
        function Sys.init 0
        push constant 6
        call Class1.set 1
        push constant 8
        call Class2.set 1
        label END
        goto END
        """
        with tempfile.TemporaryDirectory() as tmp:
            proj_dir = Path(tmp) / "StaticsDemo"
            proj_dir.mkdir()
            (proj_dir / "Class1.vm").write_text(class1_vm, encoding="utf-8")
            (proj_dir / "Class2.vm").write_text(class2_vm, encoding="utf-8")
            (proj_dir / "Sys.vm").write_text(sys_vm, encoding="utf-8")

            exit_code = vm_main(["VMTranslator.py", str(proj_dir)])
            self.assertEqual(exit_code, 0)

            asm_file = proj_dir / "StaticsDemo.asm"
            self.assertTrue(asm_file.exists())
            asm = asm_file.read_text(encoding="utf-8")

            # Must start with bootstrap
            self.assertTrue(asm.startswith("// bootstrap"))
            self.assertIn("@256", asm)
            self.assertIn("@Sys.init", asm)
            # Static variables isolated by filename
            self.assertIn("@Class1.0", asm)
            self.assertIn("@Class2.0", asm)
            # Sys.init label scoped properly
            self.assertIn("(Sys.init$END)", asm)

    def test_directory_without_sys_vm_skips_bootstrap(self):
        with tempfile.TemporaryDirectory() as tmp:
            proj_dir = Path(tmp) / "NoSys"
            proj_dir.mkdir()
            (proj_dir / "A.vm").write_text("push constant 1\n", encoding="utf-8")
            (proj_dir / "B.vm").write_text("push constant 2\nadd\n", encoding="utf-8")

            exit_code = vm_main(["VMTranslator.py", str(proj_dir)])
            self.assertEqual(exit_code, 0)

            asm = (proj_dir / "NoSys.asm").read_text(encoding="utf-8")
            self.assertNotIn("// bootstrap", asm)

    def test_invalid_segments_and_indices(self):
        with tempfile.TemporaryDirectory() as tmp:
            asm_file = Path(tmp) / "Err.asm"
            writer = CodeWriter(str(asm_file))
            try:
                with self.assertRaises(ValueError):
                    writer.write_push_pop("pop", "constant", 1)
                with self.assertRaises(ValueError):
                    writer.write_push_pop("push", "temp", 8)
                with self.assertRaises(ValueError):
                    writer.write_push_pop("pop", "pointer", 2)
            finally:
                writer.close()


class TestWebDemoAPI(unittest.TestCase):
    def test_translate_project_single_and_multi(self):
        single = translate_project(
            [{"name": "SimpleAdd.vm", "content": "push constant 7\npush constant 8\nadd\n"}],
            mode="single",
        )
        self.assertFalse(single["bootstrap"])
        self.assertEqual(single["fileName"], "SimpleAdd.asm")
        self.assertIn("M=D+M", single["asm"])

        multi = translate_project(
            [
                {"name": "Sys.vm", "content": "function Sys.init 0\nlabel HALT\ngoto HALT\n"},
                {"name": "Main.vm", "content": "function Main.main 0\npush constant 0\nreturn\n"},
            ],
            mode="project",
            project_name="MyApp",
        )
        self.assertTrue(multi["bootstrap"])
        self.assertEqual(multi["fileName"], "MyApp.asm")
        self.assertEqual(multi["fileCount"], 2)

    def test_reject_duplicate_filenames(self):
        with self.assertRaises(TranslationError):
            translate_project(
                [
                    {"name": "Main.vm", "content": "push constant 1\n"},
                    {"name": "main.vm", "content": "push constant 2\n"},
                ],
                mode="project",
            )


if __name__ == "__main__":
    unittest.main()