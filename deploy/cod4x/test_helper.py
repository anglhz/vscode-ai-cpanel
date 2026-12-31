import os
from pathlib import Path
import runpy
import shutil
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch


HELPER = runpy.run_path(str(Path(__file__).with_name("gamepanel-cod4x")))


class HelperTests(unittest.TestCase):
    def test_cod2x_library_is_private_and_existing_copy_is_preserved(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            instance = root / "sftp_anglhz/cod2/28803"
            instance.mkdir(parents=True)
            binary = instance / "cod2_lnxded"
            binary.write_text("test binary")
            binary.chmod(0o755)
            source = root / "libCoD2x.so"
            source.write_bytes(b"shared release")
            target = instance / source.name
            if os.name != "nt":
                target.symlink_to(source)

            install = HELPER["install_cod2x_library"]
            install(instance, source)
            self.assertFalse(target.is_symlink())
            self.assertEqual(target.read_bytes(), b"shared release")
            target.write_bytes(b"instance update")
            install(instance, source)
            self.assertEqual(target.read_bytes(), b"instance update")
            self.assertEqual(source.read_bytes(), b"shared release")

    def test_allowed_ports_and_arguments(self):
        parse = HELPER["parse_args"]
        self.assertEqual(parse(["provision", "sftp_anglhz", "28803"]),
                         ("provision", "sftp_anglhz", "28803"))
        self.assertEqual(parse(["logs", "28802"]), ("logs", None, "28802"))
        self.assertEqual(parse(["cod2x-install", "sftp_anglhz", "28803"]),
                         ("cod2x-install", "sftp_anglhz", "28803"))
        for args in (
            ["provision", "game_root", "28803"],
            ["delete", "../other", "28803"],
            ["delete", "sftp_anglhz", "65536"],
            ["logs", "28803.service"],
            ["logs", "028803"],
            ["logs", "28803", "extra"],
        ):
            with self.subTest(args=args), self.assertRaises(ValueError):
                parse(args)

    def test_create_two_ports_reuse_config_and_delete_one(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            template = root / "callofduty4"
            (template / "main").mkdir(parents=True)
            (template / "zone").mkdir()
            binary = template / "cod4x18_dedrun"
            binary.write_text("test binary")
            binary.chmod(0o755)
            (template / "main/cod4server.cfg").write_text("template config")
            (template / "main/base.iwd").write_text("test archive")
            (template / "runtime").mkdir()
            (template / "runtime/test.dat").write_text("runtime")
            parent = root / "sftp_anglhz/cod4"
            parent.mkdir(parents=True)
            first, second = parent / "28802", parent / "28803"
            provision = HELPER["provision_files"]
            expected_links = []
            if os.name == "nt" and not os.getenv("GAMEPANEL_TEST_SYMLINKS"):
                # Exercise the plan and paths when Windows cannot create symlinks.
                def link(source, target):
                    expected_links.append((source, target))
                    if not target.exists():
                        if source.is_dir():
                            target.mkdir()
                        else:
                            shutil.copyfile(source, target)
            else:
                link = HELPER["link_missing"]
            with patch.dict(provision.__globals__, {"link_missing": link}):
                provision(first, template)
                provision(second, template)
                (first / "main/cod4server.cfg").write_text("first config")
                provision(first, template)
            if expected_links:
                self.assertIn((template / "main/base.iwd", first / "main/base.iwd"), expected_links)
                self.assertIn((template / "zone", second / "zone"), expected_links)
            else:
                self.assertTrue((first / "main/base.iwd").is_symlink())
                self.assertTrue((second / "zone").is_symlink())
            self.assertTrue((second / "runtime/test.dat").is_file())
            self.assertEqual((first / "main/cod4server.cfg").read_text(), "first config")
            self.assertEqual((second / "main/cod4server.cfg").read_text(), "template config")

            unit = root / "cod4-28802.service"
            unit.write_text(f"User=sftp_anglhz\nWorkingDirectory={first}\nExecStart={first / binary.name} +map mp_crossfire\n")
            drop_in = root / "cod4-28802.service.d"
            drop_in.mkdir()
            (drop_in / "override.conf").touch()
            delete = HELPER["delete_instance"]
            calls = []
            with patch.dict(delete.__globals__, {
                "systemctl": lambda *args: calls.append(args),
                "as_owner": lambda uid, gid, operation: operation(),
            }):
                with self.assertRaisesRegex(ValueError, "does not match"):
                    delete(unit, drop_in, "sftp_anglhz", second, 1000, 1000)
                self.assertEqual(calls, [])
                delete(unit, drop_in, "sftp_anglhz", first, 1000, 1000)
            self.assertFalse(first.exists())
            self.assertFalse(unit.exists())
            self.assertFalse((drop_in / "override.conf").exists())
            self.assertTrue(second.is_dir())
            self.assertTrue((template / "main/base.iwd").is_file())
            self.assertEqual(calls, [("stop", unit.name), ("disable", unit.name), ("daemon-reload",)])


if __name__ == "__main__":
    unittest.main()
