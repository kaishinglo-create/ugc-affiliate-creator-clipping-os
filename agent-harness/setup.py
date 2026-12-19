from setuptools import setup, find_namespace_packages

setup(
    name="cli-anything-ugcos",
    version="0.1.0",
    description="CLI-Anything harness for UGC OS - stateful CLI for the UGC OS API and local controller",
    packages=find_namespace_packages(include=["cli_anything.*"]),
    include_package_data=True,
    package_data={
        "cli_anything.ugcos": ["skills/*.md"],
    },
    install_requires=[
        "click>=8.0.0",
    ],
    entry_points={
        "console_scripts": [
            "cli-anything-ugcos=cli_anything.ugcos.ugcos_cli:main",
        ],
    },
    python_requires=">=3.10",
)
